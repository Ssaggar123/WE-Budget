const axios = require("axios");

// ── Known merchant → category map ──────────────────────────────────
// Extend this list over time with vendors you commonly see
const MERCHANT_CATEGORY_MAP = [
  {
    keywords: [
      "swiggy", "zomato", "dominos", "domino's", "mcdonald", "mcdonald's",
      "kfc", "pizza", "pizza hut", "burger king", "subway", "starbucks",
      "cafe", "café", "coffee", "bakery", "bistro", "diner", "barbeque",
      "haldiram", "bikanervala", "chai point", "chaayos", "restaurant",
      "eatfit", "box8", "behrouz", "faasos", "ovenstory", "blinkit",
      "zepto", "instamart", "dunzo", "food", "dining", "kitchen",
    ],
    category: "Food",
  },
  {
    keywords: [
      "big bazaar", "dmart", "d-mart", "grocery", "groceries", "supermarket",
      "hypermarket", "reliance fresh", "reliance smart", "more retail",
      "spencer", "spencer's", "nature's basket", "ratnadeep", "star bazaar",
      "jiomart", "kirana", "provision", "mart", "dairy", "milk", "vegetables",
      "fruits",
    ],
    category: "Food",
  },
  {
    keywords: [
      "uber", "ola", "rapido", "indrive", "namma yatri", "metro", "irctc",
      "railway", "railways", "bus", "redbus", "indigo", "air india",
      "vistara", "spicejet", "akasa", "flight", "airlines", "toll",
      "fastag", "parking", "petrol", "diesel", "fuel", "hpcl", "bpcl",
      "iocl", "shell", "indian oil", "bharat petroleum", "hindustan petroleum",
      "nayara", "cng", "ev charging", "cab", "taxi", "auto",
    ],
    category: "Transport",
  },
  {
    keywords: [
      "apollo", "pharmacy", "medplus", "1mg", "pharmeasy", "netmeds",
      "hospital", "clinic", "diagnostic", "diagnostics", "pathology",
      "lab", "laboratory", "medical", "chemist", "drug", "dental",
      "dentist", "eye care", "optical", "lenskart", "doctor", "dr.",
      "health", "wellness", "thyrocare", "lal pathlabs",
    ],
    category: "Health",
  },
  {
    keywords: [
      "netflix", "spotify", "hotstar", "jiohotstar", "prime video",
      "amazon prime", "youtube", "bookmyshow", "pvr", "inox", "cinepolis",
      "cinema", "movie", "movies", "theatre", "theater", "gaming", "steam",
      "playstation", "xbox", "concert", "event", "club", "lounge", "amusement",
      "park", "ott", "subscription",
    ],
    category: "Entertainment",
  },
  {
    keywords: [
      "electricity", "electric", "power", "bescom", "tata power", "adani electricity",
      "bses", "msedcl", "water bill", "water supply", "broadband", "wifi",
      "wi-fi", "fiber", "fibre", "airtel", "jio", "vi", "bsnl", "postpaid",
      "dth", "tata play", "gas bill", "lpg", "indane", "bharatgas", "hp gas",
      "rent", "house rent", "maintenance", "society", "hoa", "property",
      "utility", "utilities", "bill payment",
    ],
    category: "Housing",
  },
];

const guessCategory = (text) => {
  const lower = text.toLowerCase();
  for (const entry of MERCHANT_CATEGORY_MAP) {
    if (entry.keywords.some((kw) => lower.includes(kw))) {
      return entry.category;
    }
  }
  return "Misc";
};

// ── Extract the most likely total amount from OCR text ─────────────
const extractAmount = (text) => {
  const lines = text.split("\n");

  // ── Priority 1: currency-symbol-prefixed amount (₹, Rs, INR, or OCR's "R" misread) ─
  // Matches patterns like "₹11,919", "Rs.11,919", "R11,919"
  const currencyPattern = /(?:₹|rs\.?|inr|r)\s?([0-9]{1,3}(?:,[0-9]{2,3})+(?:\.[0-9]{1,2})?|[0-9]+(?:\.[0-9]{1,2})?)/i;

  for (const line of lines) {
    const match = line.match(currencyPattern);
    if (match) {
      const val = parseFloat(match[1].replace(/,/g, ""));
      if (!isNaN(val) && val > 0 && val < 10000000) {
        return val;
      }
    }
  }

  // ── Priority 2: lines explicitly labeled total/amount/paid ─────────
  const priorityKeywords = [
    "grand total",
    "net total",
    "sub total",
    "subtotal",
    "total amount",
    "total payable",
    "net payable",
    "payable amount",
    "amount payable",
    "amount due",
    "total due",
    "balance due",
    "amount paid",
    "total paid",
    "paid amount",
    "final amount",
    "final total",
    "bill amount",
    "bill total",
    "invoice total",
    "invoice amount",
    "order total",
    "net amount",
    "gross total",
    "amount tendered",
    "total charges",
    "total",
  ];
  const numberPattern = /([0-9]+(?:,[0-9]{2,3})*(?:\.[0-9]{1,2})?)/;

  for (const line of lines) {
    const lower = line.toLowerCase();
    if (priorityKeywords.some((kw) => lower.includes(kw))) {
      const match = line.match(numberPattern);
      if (match) {
        const val = parseFloat(match[1].replace(/,/g, ""));
        if (!isNaN(val) && val > 0) return val;
      }
    }
  }

  // ── Priority 3: fallback — largest number, EXCLUDING ID/code-like lines ─
  const excludeKeywords = [
    "auth", "code", "rrn", "serial", "mid", "aid", "tid",
    "card no", "card number", "account", "acct", "bank", "acquiring",
    "app label", "transaction type", "txn id", "batch", "terminal",
    "invoice no", "invoice number", "inv no", "bill no", "receipt no",
    "order no", "ref no", "reference", "id", "gstin", "fssai", "cin",
    "pan", "tin", "hsn", "sac", "phone", "mobile", "tel", "pin",
    "pincode", "zip", "date", "time", "table", "token",
  ];

  const candidateLines = lines.filter((line) => {
    const lower = line.toLowerCase();
    return !excludeKeywords.some((kw) => lower.includes(kw));
  });

  const allNumbers = candidateLines
    .join(" ")
    .match(/([0-9]+(?:,[0-9]{2,3})*(?:\.[0-9]{1,2})?)/g);

  if (allNumbers) {
    const parsed = allNumbers
      .map((n) => parseFloat(n.replace(/,/g, "")))
      .filter((n) => !isNaN(n) && n > 0 && n < 1000000);
    if (parsed.length > 0) {
      return Math.max(...parsed);
    }
  }

  return null;
};

// ── Extract a likely merchant name (usually near the top of receipt) ─
const extractMerchant = (text) => {
  const lines = text
    .split("\n")
    .map((l) => l.trim())
    .filter((l) => l.length > 2 && l.length < 40);

  const skipPattern =
    /^\d|www\.|http|@|phone|mobile|tel|gstin|fssai|cin|invoice|receipt|tax invoice|cash memo|bill|date|time|\d{2}[\/\-]\d{2}/i;

  for (const line of lines.slice(0, 6)) {
    if (!skipPattern.test(line)) {
      return line;
    }
  }

  return lines[0] || "";
};

// ── POST /api/ocr/scan ──────────────────────────────────────────────
const scanReceipt = async (req, res) => {
  try {
    const { base64Image } = req.body;

    if (!base64Image) {
      return res.status(400).json({
        success: false,
        message: "No image provided",
      });
    }

    const ocrResponse = await axios.post(
      "https://api.ocr.space/parse/image",
      new URLSearchParams({
        apikey: process.env.OCR_API_KEY,
        base64Image: base64Image.startsWith("data:")
          ? base64Image
          : `data:image/jpeg;base64,${base64Image}`,
        OCREngine: "2",
        scale: "true",
        detectOrientation: "true",
      }),
      {
        headers: { "Content-Type": "application/x-www-form-urlencoded" },
        timeout: 20000,
      }
    );

    const result = ocrResponse.data;

    if (result.IsErroredOnProcessing) {
      return res.status(422).json({
        success: false,
        message:
          result.ErrorMessage?.[0] ||
          "Could not read the receipt. Try a clearer photo.",
      });
    }

    const parsedText = result.ParsedResults?.[0]?.ParsedText || "";

    if (!parsedText.trim()) {
      return res.status(422).json({
        success: false,
        message: "No text detected. Try a clearer, well-lit photo.",
      });
    }

    const amount = extractAmount(parsedText);
    const merchant = extractMerchant(parsedText);
    const category = guessCategory(parsedText);

    res.status(200).json({
      success: true,
      data: {
        amount: amount || "",
        description: merchant || "",
        category,
        rawText: parsedText,
      },
    });
  } catch (error) {
    res.status(500).json({
      success: false,
      message: "Failed to scan receipt",
      error: error.message,
    });
  }
};

module.exports = { scanReceipt };