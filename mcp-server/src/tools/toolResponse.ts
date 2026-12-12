import { extractBackendErrorMessage } from '../services/backendClient.js';

export function toolSuccess(payload: unknown) {
  return {
    content: [
      {
        type: 'text' as const,
        text: JSON.stringify(payload, null, 2),
      },
    ],
  };
}

export function toolError(action: string, error: unknown) {
  const message =
    typeof error === 'string' ? error : extractBackendErrorMessage(error);
  return {
    isError: true,
    content: [
      {
        type: 'text' as const,
        text: `Failed to ${action}: ${message}`,
      },
    ],
  };
}

