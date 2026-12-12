# Milk Dairy

An independent dairy management platform structured as three decoupled applications: a React web frontend, an Express/MongoDB REST API backend, and a TypeScript MCP server using Streamable HTTP transport.

## Technology Stack

- **Frontend:** React, Vite, JavaScript, React Router, Axios
- **Backend:** Node.js, Express.js, MongoDB, Mongoose, REST API
- **MCP Server:** TypeScript, Official `@modelcontextprotocol/sdk`, Streamable HTTP transport, Axios

## Folder Structure

```text
MilkDairy/
├── frontend/                  # React + Vite web application (JavaScript)
│   ├── public/                # Static SVG favicon asset
│   └── src/
│       ├── assets/            # Milk Dairy SVG logo
│       ├── components/        # Reusable common and layout components
│       ├── pages/             # Foundation overview and fallback pages
│       ├── services/          # Axios API client
│       └── styles/            # Design system CSS variables and layout styles
├── backend/                   # Node.js + Express REST API
│   └── src/
│       ├── config/            # Environment and MongoDB connection setup
│       ├── controllers/       # Route controllers (health check)
│       ├── middleware/        # Centralized error handling & 404 middleware
│       ├── models/            # Mongoose schemas for milkdiary database
│       ├── routes/            # Express API routers
│       └── utils/             # Backend ID generator
├── mcp-server/                # Independent TypeScript MCP server
│   └── src/
│       ├── config/            # MCP server environment config
│       ├── services/          # HTTP client to communicate with Express backend
│       └── tools/             # Tool registry prepared for future phases
├── .env.example               # Environment variable template
├── .gitignore
└── README.md
```

## MongoDB Database (`milkdiary`)

Mongoose models and collections configured in `backend/src/models/`:

| Model | Collection | Primary Unique ID |
| --- | --- | --- |
| `Farmer` | `farmers` | `farmerId` |
| `Animal` | `animals` | `animalId` |
| `Doctor` | `doctors` | `doctorId` |
| `Medicine` | `medicines` | `medicineId` |
| `FeedAndSupplement` | `feedandsupplements` | `productId` |
| `TreatmentRecord` | `treatmentrecords` | `treatmentRecordId` |

## Environment Variables

Copy `.env.example` to `.env` at the repository root (or inside individual service folders) and supply real values. **Never commit `.env` or database credentials.**

- `MONGODB_URI` — MongoDB Atlas connection string (defaults to the `milkdiary` database in Mongoose config)
- `MONGODB_DB_NAME` — Optional MongoDB database name override (default: `milkdiary`)
- `PORT` — Express backend port (default: `5000`)
- `MCP_SERVER_URL` — Streamable HTTP URL for the MCP server (default: `http://localhost:4000/mcp`)
- `MCP_PORT` — Optional explicit port for the MCP server (default: `4000`)
- `BACKEND_API_URL` — Backend REST API base URL used by the MCP server (default: `http://localhost:5000/api`)
- `CORS_ORIGIN` — Allowed frontend origin for backend CORS (default: `http://localhost:5173`)
- `VITE_API_BASE_URL` — Backend API base URL used by the React frontend (default: `http://localhost:5000/api`)

## Setup Instructions

Install dependencies independently in each application:

```powershell
cd backend; npm install
cd ../mcp-server; npm install
cd ../frontend; npm install
```

## Running the Applications

### 1. Backend

```powershell
cd backend
npm run dev
```

- API root: `http://localhost:5000/`
- Health check: `http://localhost:5000/api/health`

### 2. MCP Server

```powershell
cd mcp-server
npm run build
npm start
```

Or run in watch mode during development:

```powershell
cd mcp-server
npm run dev
```

- Health check: `http://localhost:4000/health`
- Streamable HTTP MCP endpoint: `http://localhost:4000/mcp`

### 3. Frontend

```powershell
cd frontend
npm run dev
```

- Web app: `http://localhost:5173`
- Production build check: `npm run build`
