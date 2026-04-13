// server.js - EcoLedger Backend
import express from 'express';
import { createServer } from 'http';
import { Server } from 'socket.io';
import cors from 'cors';

// --- Configuration ---
const PORT = 3000;
const TICKER_INTERVAL = 2000; // Broadcast price every 2 seconds
const TICKER_EVENT = 'price update';

// Initialize Express app
const app = express();
// Create an HTTP server from the Express app
const server = createServer(app);

// Initialize Socket.IO server
// We configure CORS here to allow a separate frontend application (on a different port/domain) to connect.
const io = new Server(server, {
    cors: {
        origin: "*", // Allow all origins for development (e.g., a React app running on port 5173)
        methods: ["GET", "POST"]
    }
});

// Middleware for Express
// Set up CORS for Express HTTP routes
app.use(cors());
app.use(express.json());

// --- Price Simulation Logic ---

let currentPrice = 100.00; // Starting price for the EcoLedger asset

/**
 * Simulates a small, random fluctuation in the price.
 * @returns {number} The new calculated price.
 */
function simulatePrice() {
    // Generate a random change between -0.50 and +0.50
    const change = (Math.random() - 0.5) * 1.0; // Max change of 1.0
    currentPrice += change;
    
    // Keep the price positive and format to 2 decimal places
    if (currentPrice < 0) currentPrice = 0.01;
    
    currentPrice = parseFloat(currentPrice.toFixed(2));
    return currentPrice;
}

// Start the real-time price broadcast
setInterval(() => {
    const newPrice = simulatePrice();
    const timestamp = new Date().toISOString();
    
    // Broadcast the new price to all connected clients
    io.emit(TICKER_EVENT, { 
        price: newPrice, 
        timestamp: timestamp,
        event: TICKER_EVENT
    });
    // console.log(`[TICKER] Emitted price: $${newPrice}`); // Uncomment for debugging
}, TICKER_INTERVAL);


// --- Express Routes (Standard REST/API Endpoints) ---

// Basic health check route
app.get('/', (req, res) => {
    res.status(200).send({ message: 'EcoLedger Backend is running!', status: 'OK' });
});

// Example API endpoint
app.post('/api/transactions', (req, res) => {
    // In a real app, you would process req.body here (e.g., save to a database)
    const newTransaction = { id: Date.now(), ...req.body };
    
    // Broadcast the new transaction to all connected Socket.IO clients in real-time
    io.emit('new transaction', newTransaction);
    
    console.log('Processed transaction and broadcasted via socket.');
    res.status(201).send(newTransaction);
});


// --- Socket.IO Real-time Handling ---

io.on('connection', (socket) => {
    console.log(`A user connected: ${socket.id}`);
    
    // Send the current price immediately upon connection
    socket.emit(TICKER_EVENT, { 
        price: currentPrice, 
        timestamp: new Date().toISOString(),
        event: TICKER_EVENT
    });
    
    // Example: Handle a simple chat message
    socket.on('chat message', (msg) => {
        console.log(`Received chat message: ${msg}`);
        // Broadcast the message to all connected clients (including the sender)
        io.emit('chat message', { user: socket.id, text: msg, timestamp: new Date().toISOString() });
    });

    // Handle disconnection
    socket.on('disconnect', () => {
        console.log(`User disconnected: ${socket.id}`);
    });

    // Emit a welcome message only to the newly connected client
    socket.emit('welcome', `Welcome to the EcoLedger! Your ID is ${socket.id}`);
});


// --- Start the Server ---
server.listen(PORT, () => {
    console.log(`Express server listening on http://localhost:${PORT}`);
    console.log(`Socket.IO is ready for connections on port ${PORT}`);
});
