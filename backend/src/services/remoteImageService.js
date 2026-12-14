import http from 'node:http';
import https from 'node:https';
import net from 'node:net';
import dns from 'node:dns/promises';
import path from 'node:path';
import env from '../config/env.js';
import { AppError } from '../middleware/errorHandler.js';

const BLOCKED_HOSTNAMES = new Set([
  'localhost',
  'localhost.localdomain',
  'ip6-localhost',
  'ip6-loopback',
  'metadata',
  'metadata.google.internal',
  '169.254.169.254',
]);

function ipv4ToInt(ip) {
  const parts = ip.split('.').map((part) => Number(part));
  if (parts.length !== 4 || parts.some((n) => !Number.isInteger(n) || n < 0 || n > 255)) {
    return null;
  }
  return ((parts[0] << 24) >>> 0) + (parts[1] << 16) + (parts[2] << 8) + parts[3];
}

function inCidr4(ipInt, baseIp, prefixBits) {
  const baseInt = ipv4ToInt(baseIp);
  if (ipInt === null || baseInt === null) return false;
  const mask = prefixBits === 0 ? 0 : (~0 << (32 - prefixBits)) >>> 0;
  return (ipInt & mask) === (baseInt & mask);
}

export function isPublicIpv4(ip) {
  const ipInt = ipv4ToInt(ip);
  if (ipInt === null) return false;

  const blockedCidrs = [
    ['0.0.0.0', 8],       // Current network
    ['10.0.0.0', 8],      // Private RFC1918
    ['100.64.0.0', 10],   // Carrier-grade NAT
    ['127.0.0.0', 8],     // Loopback
    ['169.254.0.0', 16],  // Link-local & cloud metadata
    ['172.16.0.0', 12],   // Private RFC1918
    ['192.0.0.0', 24],    // IETF protocol assignments
    ['192.0.2.0', 24],    // TEST-NET-1
    ['192.168.0.0', 16],  // Private RFC1918
    ['198.18.0.0', 15],   // Benchmark testing
    ['198.51.100.0', 24], // TEST-NET-2
    ['203.0.113.0', 24],  // TEST-NET-3
    ['224.0.0.0', 4],     // Multicast
    ['240.0.0.0', 4],     // Reserved / broadcast
  ];

  return !blockedCidrs.some(([base, bits]) => inCidr4(ipInt, base, bits));
}

export function isPublicIp(ip) {
  const clean = String(ip || '').trim().replace(/^\[|\]$/g, '');
  const version = net.isIP(clean);
  if (version === 4) {
    return isPublicIpv4(clean);
  }
  if (version === 6) {
    const lower = clean.toLowerCase();
    // IPv4-mapped IPv6 addresses ::ffff:a.b.c.d
    const v4Mapped = lower.match(/^::ffff:(\d+\.\d+\.\d+\.\d+)$/);
    if (v4Mapped) {
      return isPublicIpv4(v4Mapped[1]);
    }
    if (lower === '::' || lower === '::1') return false;
    if (lower.startsWith('fc') || lower.startsWith('fd')) return false; // Unique local fc00::/7
    if (lower.startsWith('fe8') || lower.startsWith('fe9') || lower.startsWith('fea') || lower.startsWith('feb')) {
      return false; // Link-local fe80::/10
    }
    if (lower.startsWith('ff')) return false; // Multicast ff00::/8
    return true;
  }
  return false;
}

export function validateRemoteImageUrlSyntax(rawUrl) {
  if (!rawUrl || typeof rawUrl !== 'string') {
    throw new AppError('Image URL is required', 400);
  }

  let parsed;
  try {
    parsed = new URL(rawUrl.trim());
  } catch {
    throw new AppError('Invalid image URL format', 400);
  }

  if (parsed.protocol !== 'http:' && parsed.protocol !== 'https:') {
    throw new AppError('Only HTTP and HTTPS image URLs are allowed', 400);
  }

  if (parsed.username || parsed.password) {
    throw new AppError('Image URLs containing embedded credentials are not allowed', 400);
  }

  const hostname = parsed.hostname.toLowerCase().replace(/\.+$/, '');
  if (
    !hostname ||
    BLOCKED_HOSTNAMES.has(hostname) ||
    hostname.endsWith('.localhost') ||
    hostname.endsWith('.local') ||
    hostname.endsWith('.internal')
  ) {
    throw new AppError(`Blocked host in image URL: ${hostname || 'empty host'}`, 400);
  }

  if (net.isIP(hostname.replace(/^\[|\]$/g, '')) && !isPublicIp(hostname)) {
    throw new AppError(`Blocked private or reserved IP address: ${hostname}`, 400);
  }

  return parsed;
}

export async function resolveAndValidateHost(hostname, lookupFn = dns.lookup) {
  const bareHost = hostname.replace(/^\[|\]$/g, '');
  if (net.isIP(bareHost)) {
    if (!isPublicIp(bareHost)) {
      throw new AppError(`Blocked private or reserved IP address: ${bareHost}`, 400);
    }
    return { address: bareHost, family: net.isIP(bareHost) };
  }

  let results;
  try {
    results = await lookupFn(bareHost, { all: true, verbatim: true });
  } catch (err) {
    throw new AppError(`Could not resolve image host '${bareHost}': ${err.message}`, 400);
  }

  if (!Array.isArray(results) || results.length === 0) {
    throw new AppError(`No DNS records found for image host '${bareHost}'`, 400);
  }

  for (const entry of results) {
    if (!isPublicIp(entry.address)) {
      throw new AppError(
        `Image host '${bareHost}' resolved to a private or non-public IP address`,
        400
      );
    }
  }

  return results[0];
}

function downloadFromPinnedIp(parsedUrl, resolvedIp, { maxBytes, timeoutMs }) {
  return new Promise((resolve, reject) => {
    const client = parsedUrl.protocol === 'https:' ? https : http;
    let settled = false;

    const finishError = (err) => {
      if (settled) return;
      settled = true;
      reject(err);
    };

    const req = client.request(
      parsedUrl,
      {
        method: 'GET',
        headers: {
          Accept: 'image/jpeg,image/png,image/webp,image/gif,image/*;q=0.8',
          'User-Agent': 'MilkDairy-ImageFetcher/1.0',
        },
        // Pin socket connection to the already-validated public IP to prevent DNS rebinding
        lookup: (_host, optsOrCb, maybeCb) => {
          const cb = typeof optsOrCb === 'function' ? optsOrCb : maybeCb;
          if (typeof optsOrCb === 'object' && optsOrCb?.all) {
            cb(null, [{ address: resolvedIp.address, family: resolvedIp.family }]);
          } else {
            cb(null, resolvedIp.address, resolvedIp.family);
          }
        },
        servername: parsedUrl.hostname,
      },
      (res) => {
        const statusCode = res.statusCode || 0;
        if (statusCode >= 300 && statusCode < 400 && res.headers.location) {
          res.resume();
          if (!settled) {
            settled = true;
            resolve({ redirectLocation: res.headers.location, statusCode });
          }
          return;
        }

        if (statusCode < 200 || statusCode >= 300) {
          res.resume();
          finishError(
            new AppError(`Remote image URL returned HTTP status ${statusCode}`, 400)
          );
          return;
        }

        const contentType = String(res.headers['content-type'] || '').toLowerCase();
        if (
          contentType &&
          !contentType.startsWith('image/') &&
          !contentType.includes('application/octet-stream')
        ) {
          res.resume();
          finishError(
            new AppError(
              `URL does not point to a supported image (received Content-Type: ${contentType})`,
              400
            )
          );
          return;
        }

        const contentLength = Number(res.headers['content-length'] || 0);
        if (Number.isFinite(contentLength) && contentLength > maxBytes) {
          res.destroy();
          finishError(
            new AppError(
              `Remote image exceeds maximum allowed size of ${Math.round(maxBytes / (1024 * 1024))} MB`,
              400
            )
          );
          return;
        }

        const chunks = [];
        let totalBytes = 0;

        res.on('data', (chunk) => {
          totalBytes += chunk.length;
          if (totalBytes > maxBytes) {
            res.destroy();
            finishError(
              new AppError(
                `Remote image exceeds maximum allowed size of ${Math.round(maxBytes / (1024 * 1024))} MB`,
                400
              )
            );
            return;
          }
          chunks.push(chunk);
        });

        res.on('end', () => {
          if (settled) return;
          settled = true;
          resolve({
            buffer: Buffer.concat(chunks),
            contentType: contentType.split(';')[0].trim(),
            finalUrl: parsedUrl.toString(),
          });
        });

        res.on('error', (err) => {
          finishError(new AppError(`Failed reading remote image stream: ${err.message}`, 502));
        });
      }
    );

    req.setTimeout(timeoutMs, () => {
      req.destroy();
      finishError(new AppError(`Remote image fetch timed out after ${timeoutMs}ms`, 504));
    });

    req.on('error', (err) => {
      finishError(new AppError(`Unable to reach image URL: ${err.message}`, 502));
    });

    req.end();
  });
}

export async function fetchRemoteImageSecurely(rawUrl, options = {}) {
  const maxRedirects = options.maxRedirects ?? 3;
  const maxBytes = options.maxBytes ?? env.maxImageDownloadBytes;
  const timeoutMs = options.timeoutMs ?? env.remoteImageTimeoutMs;
  const lookupFn = options.lookupFn ?? dns.lookup;
  const transportFn = options.transportFn ?? downloadFromPinnedIp;

  let currentUrl = rawUrl;

  for (let hop = 0; hop <= maxRedirects; hop++) {
    const parsedUrl = validateRemoteImageUrlSyntax(currentUrl);
    const resolvedIp = await resolveAndValidateHost(parsedUrl.hostname, lookupFn);
    const result = await transportFn(parsedUrl, resolvedIp, { maxBytes, timeoutMs });

    if (result.redirectLocation) {
      if (hop === maxRedirects) {
        throw new AppError('Too many redirects while fetching image URL', 400);
      }
      currentUrl = new URL(result.redirectLocation, parsedUrl).toString();
      continue;
    }

    const baseName = path.basename(parsedUrl.pathname || '') || 'remote-image.jpg';
    return {
      buffer: result.buffer,
      contentType: result.contentType,
      filename: baseName,
      finalUrl: result.finalUrl,
    };
  }

  throw new AppError('Unable to fetch remote image', 400);
}
