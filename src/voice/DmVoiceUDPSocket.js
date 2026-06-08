const dgram = require('dgram');

class DmVoiceUDPSocket {
    constructor(connection, ip, port, ssrc) {
        this.connection = connection;
        this.ip = ip;
        this.port = port;
        this.ssrc = ssrc;
        this.socket = dgram.createSocket('udp4');
        this.secretKey = null;

        this.socket.on('error', (err) => connection.emit('error', err));
        this.keepAliveInterval = null;
    }

    startKeepAlive() {
        if (this.keepAliveInterval) return;
        this.keepAliveInterval = setInterval(() => {
            const keepAlive = Buffer.alloc(5);
            this.send(keepAlive);
        }, 5000);
    }

    async performHolePunch() {
        return new Promise((resolve, reject) => {
            const timeout = setTimeout(() => reject(new Error('UDP Hole Punch Timeout')), 5000);

            this.socket.once('message', (message) => {
                clearTimeout(timeout);

                this.connection.manager.client.emit('debug', `[DmVoiceUDP] Hole punch response received (${message.length} bytes): ${message.toString('hex')}`);

                let ipStr = '';
                for (let i = 8; i < 72; i++) {
                    if (message[i] === 0) break;
                    ipStr += String.fromCharCode(message[i]);
                }

                const portBE = message.readUInt16BE(72);
                const portLE = message.readUInt16LE(72);
                const portNumber = portBE > portLE ? portBE : portLE;

                resolve({ ip: ipStr, port: portNumber });
            });

            const blankMessage = Buffer.alloc(74);
            blankMessage.writeUInt16BE(1, 0); // Type 1 (request)
            blankMessage.writeUInt16BE(70, 2); // Length 70
            blankMessage.writeUInt32BE(this.ssrc, 4);

            this.socket.send(blankMessage, 0, blankMessage.length, this.port, this.ip);
        });
    }

    send(packet) {
        if (this.socket) {
            this.socket.send(packet, 0, packet.length, this.port, this.ip);
        }
    }

    destroy() {
        if (this.keepAliveInterval) clearInterval(this.keepAliveInterval);
        if (this.socket) {
            try { this.socket.close(); } catch (e) { /* ignore */ }
            this.socket = null;
        }
    }
}

module.exports = DmVoiceUDPSocket;
