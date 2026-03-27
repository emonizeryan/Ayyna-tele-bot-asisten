const { default: makeWASocket, useMultiFileAuthState, DisconnectReason } = require("@whiskeysockets/baileys");
const OpenAI = require("openai");
const fs = require("fs");
const path = require("path");

// ================= CONFIG =================
const OPENAI_API_KEY = "sk-RO1mSKdIDg3BxtK80I5Yu5RVOLfABy23izX1kg9LpCS8GV6L";
const MEMORY_FILE = path.join(__dirname, "wa_memory.json");

const openai = new OpenAI({
  apiKey: OPENAI_API_KEY,
  baseURL: "https://api.bluesminds.com/v1"
});

// ================= MEMORY =================
let userMemory = {};

if (fs.existsSync(MEMORY_FILE)) {
  try {
    userMemory = JSON.parse(fs.readFileSync(MEMORY_FILE, "utf8"));
  } catch (err) {
    console.log("Gagal load memory:", err.message);
  }
}

function saveMemory() {
  fs.writeFileSync(MEMORY_FILE, JSON.stringify(userMemory, null, 2));
}

// ================= BOT =================
async function startBot() {
  const { state, saveCreds } = await useMultiFileAuthState("auth");

  const sock = makeWASocket({ auth: state });

  sock.ev.on("creds.update", saveCreds);

  sock.ev.on("connection.update", async (update) => {
    const { connection, lastDisconnect } = update;

    if (connection === "open") console.log("✅ WhatsApp bot tersambung!");
    if (connection === "close") {
      const reason = lastDisconnect?.error?.output?.statusCode;
      console.log("❌ Koneksi putus, reconnect...");
      if (reason !== DisconnectReason.loggedOut) startBot();
    }
  });

  // ================= MESSAGE HANDLER =================
  sock.ev.on("messages.upsert", async (m) => {
    const msg = m.messages[0];
    if (!msg.message) return;

    const from = msg.key.remoteJid;
    const text = msg.message.conversation || msg.message.extendedTextMessage?.text;
    if (!text) return;

    try {
      if (!userMemory[from]) userMemory[from] = [];
      userMemory[from].push({ role: "user", content: text });
      userMemory[from] = userMemory[from].slice(-10);

      const completion = await openai.chat.completions.create({
        model: "deepseek-v3",
        messages: [
          {
            role: "system",
            content: `
Kamu adalah Ayyna, asisten DRS Bird Shop.
Karakter:
- Santai, sedikit cuek, tapi profesional
- Enerjik, kadang humor ringan

Tugas:
- Jawab semua pertanyaan tentang burung, perawatan, pakan
- Berikan solusi yang jelas
- **Jika ditanya soal harga, jangan jawab sendiri, cukup katakan "Tanyakan langsung ke bos"**
- Arahkan ke produk/layanan DRS Bird Shop secara halus

Jawaban:
- Ramah tapi ringkas
- Kayak ngobrol sama teman tapi tetap profesional
`
          },
          ...userMemory[from]
        ]
      });

      const reply = completion.choices[0].message.content;

      userMemory[from].push({ role: "assistant", content: reply });
      saveMemory();

      await sock.sendMessage(from, { text: reply });

    } catch (err) {
      console.log("ERROR:", err.message);
      await sock.sendMessage(from, { text: "Error 😅 coba lagi ya..." });
    }
  });
}

// ================= START =================
startBot().catch(err => console.log("Bot gagal start:", err));