// server.js
import express from "express";
import dotenv from "dotenv";
import Stripe from "stripe";
import cors from "cors";
import path from "path";
import { fileURLToPath } from "url";

dotenv.config();

const stripe = new Stripe(process.env.STRIPE_SECRET_KEY);
const app = express();

// Fix __dirname for ES Modules
const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

// Middleware
app.use(express.static(path.join(__dirname, "public"))); // Serve HTML/CSS/JS
app.use(cors());
app.use(express.json());

// ✅ Serve your main website
app.get("/", (req, res) => {
  res.sendFile(path.join(__dirname, "public", "index.html"));
});

// ✅ Create Stripe Checkout Session with UPI
app.post("/create-checkout-session", async (req, res) => {
  try {
    const { items } = req.body;

    // Convert your items into Stripe line items
    const line_items = items.map((item) => ({
      price_data: {
        currency: "inr",
        product_data: {
          name: item.name,
        },
        unit_amount: item.price * 100, // Stripe expects paise
      },
      quantity: item.quantity,
    }));

    const session = await stripe.checkout.sessions.create({
      payment_method_types: ["card", "upi"], // 💥 Added UPI here
      line_items,
      mode: "payment",
      success_url: "http://localhost:4242/success.html",
      cancel_url: "http://localhost:4242/cancel.html",
    });

    res.json({ id: session.id });
  } catch (err) {
    console.error("Checkout Error:", err);
    res.status(500).json({ error: err.message });
  }
});

// ✅ Start the server
const PORT = 4242;
app.listen(PORT, () => console.log(`✅ Server running at http://localhost:${PORT}`));
