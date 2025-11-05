const express = require('express');
const http = require('http');
const { Server } = require('socket.io');
const cors = require('cors');
const geoip = require('geoip-lite');

const app = express();
app.use(cors());
app.use(express.static('public'));

const server = http.createServer(app);
const io = new Server(server);

let waitingUser = null;

io.on('connection', socket => {
    console.log('User connected:', socket.id);

    socket.on('find-stranger', () => {
        if (waitingUser) {
            // connect two users
            socket.emit('match', waitingUser.id);
            waitingUser.emit('match', socket.id);
            waitingUser = null;
        } else {
            waitingUser = socket;
        }
    });

    socket.on('offer', (data) => {
        io.to(data.to).emit('offer', { sdp: data.sdp, from: socket.id });
    });

    socket.on('answer', (data) => {
        io.to(data.to).emit('answer', { sdp: data.sdp, from: socket.id });
    });

    socket.on('ice-candidate', (data) => {
        io.to(data.to).emit('ice-candidate', data.candidate);
    });

    socket.on('disconnect', () => {
        if (waitingUser && waitingUser.id === socket.id) waitingUser = null;
    });
});

server.listen(10000, () => console.log('Chatterly running on port 10000'));
