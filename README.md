# Financial News Sentiment Analyzer

A full-stack web application that analyzes financial news articles at the paragraph level, providing sentiment analysis with visual insights.

## Features

- URL-based article input with validation
- Automatic article scraping and text extraction
- Paragraph-level sentiment analysis (Positive, Negative, Neutral)
- Confidence scoring for each prediction
- Visual sentiment distribution charts
- Color-coded paragraph highlighting
- Overall article sentiment summary

## Tech Stack

**Frontend:**
- React 18 + TypeScript
- Tailwind CSS
- Vite
- Lucide React (icons)

**Backend:**
- Node.js + Express
- Cheerio (web scraping)
- Axios (HTTP requests)
- Python 3 (sentiment model inference)

**ML Model:**
- Ensemble meta-model (RoBERTa + DistilBERT)
- Serialized with pickle/joblib

## Getting Started

### Prerequisites

- Node.js 18+ and npm
- Python 3.8+ (for sentiment model)
- Python packages: torch, transformers, joblib, numpy

### Installation

1. Install frontend dependencies:
```bash
npm install
```

2. Install backend dependencies:
```bash
cd server
npm install
```

### Running the Application

**IMPORTANT:** You must start BOTH the backend server and frontend for the application to work.

#### Option 1: Using the startup script

1. Start the backend server (in one terminal):
```bash
./start-backend.sh
```
The API will run on `http://localhost:3001`

2. In a separate terminal, start the frontend:
```bash
npm run dev
```
The app will run on `http://localhost:5173`

#### Option 2: Manual startup

1. Start the backend server (in one terminal):
```bash
cd server
npm start
```

2. In a separate terminal, start the frontend:
```bash
npm run dev
```

**Troubleshooting "Failed to fetch" errors:**
- Make sure the backend server is running on port 3001
- Check that you see the message: "🚀 Sentiment Analysis API running on http://localhost:3001"
- If the port is in use, stop any other processes using port 3001
- Verify the backend is responding: `curl http://localhost:3001/api/health`

### Usage

1. Paste a financial news article URL into the input field
2. Click "Analyze Sentiment"
3. View the results:
   - Overall sentiment summary with statistics
   - Sentiment distribution chart
   - Paragraph-by-paragraph breakdown with color-coded highlighting

## Model Integration

The application is designed to work seamlessly with the trained meta-model (`meta_model.pkl`).

**Important:** The `.pkl` file can be replaced with updated versions without any code changes. Simply drop the new model file into the `server/` directory.

Until the final model is provided, the system uses a mock sentiment analyzer for demonstration purposes.

## Project Structure

```
project/
├── src/                    # Frontend React app
│   ├── components/         # React components
│   ├── types.ts           # TypeScript interfaces
│   └── App.tsx            # Main app component
├── server/                # Backend Node.js server
│   ├── index.js          # Express server
│   ├── sentiment_model.py # Python inference script
│   └── package.json      # Backend dependencies
└── package.json          # Frontend dependencies
```

## API Endpoints

### POST /api/analyze
Analyzes a financial news article from a given URL.

**Request:**
```json
{
  "url": "https://example.com/article"
}
```

**Response:**
```json
{
  "success": true,
  "url": "https://example.com/article",
  "totalParagraphs": 5,
  "paragraphs": [
    {
      "text": "Article paragraph text...",
      "sentiment": "Positive",
      "confidence": 0.92
    }
  ],
  "summary": {
    "overall": "Positive",
    "distribution": {
      "Positive": 3,
      "Negative": 1,
      "Neutral": 1
    },
    "averageConfidence": 0.85
  }
}
```

## License

MIT
