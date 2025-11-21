import 'dotenv/config';
import express from 'express';
import cors from 'cors';
import path from 'path';
import multer from 'multer';
import { fileURLToPath } from 'url';
import { GoogleGenAI } from '@google/genai';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const app = express();
const upload = multer();

const ai = new GoogleGenAI({ apikey: process.env.GEMINI_API_KEY });

const GEMINI_MODEL = 'gemini-2.0-flash-lite';

app.use(express.static(path.join(__dirname, 'public')));

app.use(cors());
app.use(express.json());

const PORT = 3000;
app.listen(PORT, '0.0.0.0', () => {
    console.log(`Server ready on http://localhost:${PORT}`);
});

app.post('/api/chat', upload.single('file'), async (req, res) => {
    try {
        let { conversation } = req.body;

        // Parse conversation if it's a string (which it will be with FormData)
        if (typeof conversation === 'string') {
            conversation = JSON.parse(conversation);
        }

        if (!Array.isArray(conversation)) throw new Error('Message must be an array!');

        const contents = conversation.map(({ role, text }) => ({
            role,
            parts: [{ text }]
        }));

        // If a file is uploaded, attach it to the last message (assuming it's the user's current message)
        if (req.file) {
            const lastMsg = contents[contents.length - 1];
            if (lastMsg && lastMsg.role === 'user') {
                lastMsg.parts.push({
                    inlineData: {
                        data: req.file.buffer.toString('base64'),
                        mimeType: req.file.mimetype
                    }
                });
            }
        }

        const response = await ai.models.generateContent({
            model: GEMINI_MODEL,
            contents,
            config: {
                systemInstruction: "Balas dengan menggunakan bahasa Indonesia yang jaksel gaul banget dan mudah dimengerti"
            }
        });
        res.status(200).json({ result: response.text });
    } catch (e) {
        console.error(e);
        res.status(500).json({ error: e.message })
    }
})