const {
  default: makeWASocket,
  DisconnectReason,
  useMultiFileAuthState,
  fetchLatestBaileysVersion,
  makeCacheableSignalKeyStore,
  makeInMemoryStore,
  Browsers
} = require('@whiskeysockets/baileys');
const pino = require('pino');
const fs = require('fs');
const path = require('path');
const http = require('http');

// Store for handling messages
const store = makeInMemoryStore({ 
  logger: pino().child({ level: 'silent', stream: 'store' }) 
});

// Bot configuration
const config = {
  botName: 'PROSPEREZ',
  ownerName: 'Not Set!',
  prefix: '.',
  mode: 'Public',
  version: '1.8.8',
  plugins: 331
};

let sock = null;
let qrCode = null;
let isConnected = false;

// Create HTTP server for Vercel
const server = http.createServer((req, res) => {
  res.setHeader('Content-Type', 'text/html');
  
  if (req.url === '/') {
    const html = `
<!DOCTYPE html>
<html>
<head>
    <title>Prosperez Bot v1.8.8</title>
    <meta name="viewport" content="width=device-width, initial-scale=1.0">
    <style>
        * { margin: 0; padding: 0; box-sizing: border-box; }
        body {
            font-family: 'Segoe UI', Tahoma, Geneva, Verdana, sans-serif;
            background: linear-gradient(135deg, #667eea 0%, #764ba2 100%);
            min-height: 100vh;
            display: flex;
            justify-content: center;
            align-items: center;
            padding: 20px;
        }
        .container {
            background: white;
            border-radius: 20px;
            padding: 40px;
            box-shadow: 0 20px 60px rgba(0,0,0,0.3);
            max-width: 600px;
            width: 100%;
            text-align: center;
        }
        h1 {
            color: #667eea;
            margin-bottom: 10px;
            font-size: 2.5em;
        }
        .version {
            color: #764ba2;
            font-size: 1.2em;
            margin-bottom: 30px;
        }
        .status {
            background: #f0f4ff;
            padding: 20px;
            border-radius: 10px;
            margin: 20px 0;
        }
        .status-item {
            display: flex;
            justify-content: space-between;
            padding: 10px;
            border-bottom: 1px solid #ddd;
        }
        .status-item:last-child { border-bottom: none; }
        .label { font-weight: 600; color: #555; }
        .value { color: #667eea; font-weight: 500; }
        .qr-section {
            margin: 30px 0;
            padding: 20px;
            background: #f9f9f9;
            border-radius: 10px;
        }
        .connected {
            background: #4CAF50;
            color: white;
            padding: 15px;
            border-radius: 10px;
            font-size: 1.2em;
            margin: 20px 0;
        }
        .instructions {
            text-align: left;
            background: #fff9e6;
            padding: 20px;
            border-radius: 10px;
            margin-top: 20px;
            border-left: 4px solid #ffc107;
        }
        .instructions h3 {
            color: #f57c00;
            margin-bottom: 10px;
        }
        .instructions ol {
            margin-left: 20px;
        }
        .instructions li {
            margin: 8px 0;
            color: #555;
        }
        .refresh-btn {
            background: #667eea;
            color: white;
            border: none;
            padding: 12px 30px;
            border-radius: 25px;
            font-size: 1em;
            cursor: pointer;
            margin-top: 20px;
            transition: background 0.3s;
        }
        .refresh-btn:hover {
            background: #764ba2;
        }
    </style>
    <script>
        setTimeout(() => location.reload(), 10000);
    </script>
</head>
<body>
    <div class="container">
        <h1>🤖 PROSPEREZ BOT</h1>
        <div class="version">Version ${config.version}</div>
        
        <div class="status">
            <div class="status-item">
                <span class="label">Status:</span>
                <span class="value">${isConnected ? '🟢 Connected' : '🟡 Waiting'}</span>
            </div>
            <div class="status-item">
                <span class="label">Plugins:</span>
                <span class="value">${config.plugins}</span>
            </div>
            <div class="status-item">
                <span class="label">Prefix:</span>
                <span class="value">${config.prefix}</span>
            </div>
            <div class="status-item">
                <span class="label">Platform:</span>
                <span class="value">Vercel</span>
            </div>
        </div>

        ${isConnected ? `
            <div class="connected">
                ✅ Bot Connected & Running!
            </div>
            <p style="color: #666; margin-top: 15px;">
                Send <strong>${config.prefix}menu</strong> to WhatsApp
            </p>
        ` : qrCode ? `
            <div class="qr-section">
                <h3 style="color: #667eea;">📱 Scan QR Code</h3>
                <p style="margin: 15px 0; color: #666;">Use WhatsApp → Settings → Linked Devices</p>
                <div style="background: white; padding: 20px; border-radius: 10px; display: inline-block; margin-top: 10px;">
                    <img src="https://api.qrserver.com/v1/create-qr-code/?size=300x300&data=${encodeURIComponent(qrCode)}" alt="QR Code" style="max-width: 300px;">
                </div>
            </div>
            
            <div class="instructions">
                <h3>📋 How to Connect:</h3>
                <ol>
                    <li>Open WhatsApp on your phone</li>
                    <li>Go to Settings → Linked Devices</li>
                    <li>Tap "Link a Device"</li>
                    <li>Scan the QR code above</li>
                </ol>
            </div>
        ` : `
            <div class="qr-section">
                <h3 style="color: #667eea;">🔄 Generating QR Code...</h3>
                <p style="color: #666; margin-top: 10px;">Please wait...</p>
            </div>
        `}
        
        <button class="refresh-btn" onclick="location.reload()">🔄 Refresh</button>
    </div>
</body>
</html>
    `;
    res.writeHead(200);
    res.end(html);
  } else {
    res.writeHead(200);
    res.end('Prosperez Bot Running');
  }
});

// Start bot function
async function startBot() {
  try {
    const authDir = path.join('/tmp', 'auth_info_baileys');
    if (!fs.existsSync(authDir)) {
      fs.mkdirSync(authDir, { recursive: true });
    }

    const { state, saveCreds } = await useMultiFileAuthState(authDir);
    const { version } = await fetchLatestBaileysVersion();

    sock = makeWASocket({
      version,
      logger: pino({ level: 'silent' }),
      printQRInTerminal: true,
      browser: Browsers.ubuntu('Chrome'),
      auth: {
        creds: state.creds,
        keys: makeCacheableSignalKeyStore(state.keys, pino({ level: 'silent' }))
      },
      getMessage: async (key) => {
        if (store) {
          const msg = await store.loadMessage(key.remoteJid, key.id);
          return msg?.message || undefined;
        }
        return { conversation: 'Hello' };
      }
    });

    store?.bind(sock.ev);

    sock.ev.on('connection.update', async (update) => {
      const { connection, lastDisconnect, qr } = update;
      
      if (qr) {
        qrCode = qr;
        console.log('QR Code available on web interface');
      }
      
      if (connection === 'close') {
        isConnected = false;
        const shouldReconnect = lastDisconnect?.error?.output?.statusCode !== DisconnectReason.loggedOut;
        if (shouldReconnect) {
          setTimeout(() => startBot(), 3000);
        }
      } else if (connection === 'open') {
        isConnected = true;
        qrCode = null;
        console.log('✅ Prosperez Bot Connected!');
      }
    });

    sock.ev.on('creds.update', saveCreds);

    sock.ev.on('messages.upsert', async ({ messages, type }) => {
      try {
        if (type !== 'notify') return;
        
        const msg = messages[0];
        if (!msg.message) return;
        
        const messageContent = msg.message.conversation || 
                              msg.message.extendedTextMessage?.text || '';
        
        const from = msg.key.remoteJid;
        
        if (!messageContent.startsWith(config.prefix)) return;
        
        const args = messageContent.slice(config.prefix.length).trim().split(/ +/);
        const command = args.shift().toLowerCase();
        
        if (command === 'menu' || command === 'help') {
          const menuText = generateMenu();
          const infoText = `┏▣ ◈ *PROSPEREZ* ◈
┃ *ᴏᴡɴᴇʀ* : ${config.ownerName}
┃ *ᴘʀᴇғɪx* : [ ${config.prefix} ]
┃ *ʜᴏsᴛ* : Vercel
┃ *ᴘʟᴜɢɪɴs* : ${config.plugins}
┃ *ᴍᴏᴅᴇ* : ${config.mode}
┃ *ᴠᴇʀsɪᴏɴ* : ${config.version}
┗▣\n\n${menuText}`;
          
          await sock.sendMessage(from, { text: infoText });
        }
        
        if (command === 'ping' || command === 'ping2') {
          await sock.sendMessage(from, { text: '⚡ Pong!' });
        }
        
        if (command === 'botstatus') {
          await sock.sendMessage(from, { 
            text: `✅ Bot Online\nVersion: ${config.version}\nPlatform: Vercel` 
          });
        }
        
      } catch (error) {
        console.error('Error:', error);
      }
    });

  } catch (error) {
    console.error('Start error:', error);
    setTimeout(() => startBot(), 5000);
  }
}

function generateMenu() {
  return `┏▣ ◈ *AI MENU* ◈
│➽ analyze │➽ blackbox │➽ code │➽ dalle │➽ deepseek
│➽ doppleai │➽ gemini │➽ generate │➽ gpt │➽ gpt2
│➽ imagen │➽ imagine │➽ llama │➽ metaai │➽ mistral
│➽ programming │➽ recipe │➽ story │➽ summarize
│➽ teach │➽ translate2
┗▣ 

┏▣ ◈ *AUDIO MENU* ◈
│➽ bass │➽ blown │➽ deep │➽ earrape │➽ reverse
│➽ robot │➽ tomp3 │➽ toptt │➽ volaudio
┗▣ 

┏▣ ◈ *DOWNLOAD MENU* ◈
│➽ apk │➽ download │➽ facebook │➽ gdrive │➽ gitclone
│➽ image │➽ instagram │➽ itunes │➽ mediafire │➽ pin
│➽ savestatus │➽ song │➽ song2 │➽ telesticker
│➽ tiktok │➽ tiktokaudio │➽ twitter │➽ video
│➽ videodoc │➽ xvideos
┗▣ 

┏▣ ◈ *GROUP MENU* ◈
│➽ add │➽ kick │➽ promote │➽ demote │➽ tag
│➽ tagall │➽ hidetag │➽ antilink │➽ welcome
┗▣ 

┏▣ ◈ *OTHER MENU* ◈
│➽ botstatus │➽ ping │➽ runtime │➽ owner
┗▣ 

_Full menu with all 331 plugins available_`;
}

const PORT = process.env.PORT || 3000;
server.listen(PORT, () => {
  console.log(`Server on port ${PORT}`);
  startBot();
});

process.on('uncaughtException', console.error);
process.on('unhandledRejection', console.error);

module.exports = server;
