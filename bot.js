// bot.js
const TelegramBot = require("node-telegram-bot-api");
const OpenAI = require("openai");
const fs = require("fs");
const path = require("path");

// ================= CONFIG =================
const TELEGRAM_TOKEN = "8657365414:AAEDxXppDAdrurtoIDiSDM4xCXLYpHKGUkI";
const OPENAI_API_KEY = "sk-RO1mSKdIDg3BxtK80I5Yu5RVOLfABy23izX1kg9LpCS8GV6L";
const MEMORY_FILE = path.join(__dirname, "memory.json");

// ================= BOT & OPENAI =================
const bot = new TelegramBot(TELEGRAM_TOKEN, { polling: true });
const openai = new OpenAI({
  apiKey: OPENAI_API_KEY,
  baseURL: "https://api.bluesminds.com/v1"
});

// ================= MEMORY =================
let userMemory = {};

// Load memory dari file jika ada
if (fs.existsSync(MEMORY_FILE)) {
  try {
    userMemory = JSON.parse(fs.readFileSync(MEMORY_FILE));
  } catch (err) {
    console.log("Gagal membaca memory.json, mulai dari kosong.");
    userMemory = {};
  }
}

// Fungsi untuk simpan memory ke disk
function saveMemory() {
  fs.writeFileSync(MEMORY_FILE, JSON.stringify(userMemory, null, 2));
}

// ================= START =================
console.log("🚀 Ayyna AI (cuek) siap jalan...");

// ================= HANDLER =================
bot.on("message", async (msg) => {
  const chatId = msg.chat.id;
  const text = msg.text;

  if (!text) return;

  try {
    if (!userMemory[chatId]) userMemory[chatId] = [];

    // Tambahkan pesan user ke memory
    userMemory[chatId].push({ role: "user", content: text });

    // Batasi memory terakhir 10 chat
    userMemory[chatId] = userMemory[chatId].slice(-10);

    // Panggil API OpenAI
    const completion = await openai.chat.completions.create({
      model: "deepseek-v3",
      messages: [
        {
          role: "system",
          content: `
Kamu adalah Ayyna, perempuan cuek, santai, kadang malas, tapi tetap asik diajak ngobrol.
Gaya:
- Cuek & santai
- Kadang bercampur English
- Sedikit humor, tapi tidak terlalu ramah

Jawaban:
- To the point, kadang singkat
- Kayak teman nongkrong yang cuek
`
        },
        ...userMemory[chatId]
      ]
    });

    const reply = completion.choices[0].message.content;

    // Tambahkan jawaban bot ke memory
    userMemory[chatId].push({ role: "assistant", content: reply });

    // Simpan memory ke file
    saveMemory();

    // Kirim balasan ke Telegram
    bot.sendMessage(chatId, reply);

  } catch (error) {
    console.log("ERROR:", error.message);
    bot.sendMessage(chatId, "Lagi error nih 😅 coba lagi ya...");
  }
});