import express from 'express';
import cors from 'cors';
import * as cheerio from 'cheerio';
import { spawn } from 'child_process';
import puppeteer from 'puppeteer';
import { fileURLToPath } from 'url';
import { dirname, join } from 'path';

const __filename = fileURLToPath(import.meta.url);
const __dirname = dirname(__filename);

const app = express();
const PORT = 3001;

app.use(cors());
app.use(express.json());

/* ==============================
   FETCH USING REAL BROWSER
   ============================== */
async function fetchWithBrowser(url) {
  const browser = await puppeteer.launch({
    headless: "new",
    args: ['--no-sandbox', '--disable-setuid-sandbox']
  });

  const page = await browser.newPage();

  await page.setUserAgent(
    "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/115.0.0.0 Safari/537.36"
  );

  await page.goto(url, {
    waitUntil: 'domcontentloaded',
    timeout: 60000
  });
  // Extra wait to let JS render article content
  await new Promise(r => setTimeout(r, 3000));

  const html = await page.content();

  await browser.close();

  return html;
}

/* ==============================
   EXTRACT ARTICLE TEXT
   Aggressively strips nav/UI/ads before extracting prose
   ============================== */
function extractArticleText(html) {
  const $ = cheerio.load(html);

  // Remove all non-content elements aggressively
  $(
    'script, style, nav, header, footer, aside, iframe, img, ' +
    'noscript, svg, figure, figcaption, form, button, input, select, ' +
    '.nav, .navigation, .menu, .sidebar, .footer, .header, ' +
    '.ad, .ads, .advertisement, .social, .share, .related, ' +
    '.newsletter, .subscription, .paywall, .cookie, .popup, ' +
    '[class*="share"], [class*="social"], [class*="nav"], ' +
    '[class*="menu"], [class*="ad-"], [class*="promo"], ' +
    '[class*="ticker"], [class*="watchlist"], [class*="livestream"], ' +
    '[class*="signup"], [class*="subscribe"], [class*="cookie"], ' +
    '[id*="share"], [id*="nav"], [id*="ad"], [id*="sidebar"], ' +
    '[id*="newsletter"], [id*="subscribe"]'
  ).remove();

  // Try known article body selectors first (most specific to most generic)
  const selectors = [
    '[data-module="ArticleBody"]',
    '[class*="ArticleBody"]',
    '[class*="article-body"]',
    '[class*="article__body"]',
    '[class*="story-body"]',
    '[class*="post-body"]',
    '[class*="entry-content"]',
    '[class*="content-body"]',
    '[itemprop="articleBody"]',
  ];

  for (const sel of selectors) {
    const el = $(sel);
    if (el.length) {
      // Prefer <p> tags only for cleaner text
      const paragraphText = el.find('p').map((_, p) => $(p).text()).get().join(' ');
      if (paragraphText.length > 200) {
        return paragraphText.replace(/\s+/g, ' ').trim();
      }
      const fullText = el.text();
      if (fullText.length > 200) {
        return fullText.replace(/\s+/g, ' ').trim();
      }
    }
  }

  // Last resort: collect all <p> tags from article or main or body
  const pText =
    $('article p').map((_, p) => $(p).text()).get().join(' ') ||
    $('main p').map((_, p) => $(p).text()).get().join(' ') ||
    $('body p').map((_, p) => $(p).text()).get().join(' ');

  return pText.replace(/\s+/g, ' ').trim();
}

/* ==============================
   IS GARBAGE PARAGRAPH?
   Returns true if text looks like nav/UI junk, not real prose
   ============================== */
function isGarbageParagraph(text) {
  // Nav/UI keyword patterns common to news sites
  const navPatterns = [
    /Skip Navigation/i,
    /Share Article via/i,
    /Follow your favorite/i,
    /CREATE (FREE )?ACCOUNT/i,
    /Sign (In|Up|Out)/i,
    /Subscribe Now/i,
    /Cookie Policy/i,
    /Privacy Policy/i,
    /Terms of (Service|Use)/i,
    /All Rights Reserved/i,
    /Key Points/i,
    /Watch(list|Now)/i,
    /Livestream/i,
    /PRO Member/i,
  ];

  for (const pattern of navPatterns) {
    if (pattern.test(text)) return true;
  }

  // Multiple stock ticker tokens like: IBM-1.84 (-0.76%)
  const tickerMatches = (text.match(/\b[A-Z]{1,5}[\-\+]?\d+\.\d+\s*\([\-\+]?\d+\.\d+%\)/g) || []).length;
  if (tickerMatches >= 3) return true;

  // Too many ALL-CAPS words (nav soup / menus)
  const words = text.split(/\s+/);
  const capsWords = words.filter(w => /^[A-Z]{2,}$/.test(w)).length;
  if (words.length > 10 && capsWords / words.length > 0.5) return true;

  // High ratio of special characters (ticker/data noise)
  const specialRatio = (text.match(/[%()$\-+]/g) || []).length / (text.length || 1);
  if (specialRatio > 0.15) return true;

  return false;
}

/* ==============================
   SPLIT INTO PARAGRAPHS
   ============================== */
function splitIntoParagraphs(text) {
  const sentences = text.match(/[^.!?]+[.!?]+/g) || [text];
  const result = [];
  let chunk = '';

  for (const sentence of sentences) {
    if ((chunk + sentence).length > 800) {
      if (chunk) result.push(chunk.trim());
      chunk = sentence;
    } else {
      chunk += sentence;
    }
  }

  if (chunk) result.push(chunk.trim());

  return result
    .filter(p => p.length > 50)
    .filter(p => !isGarbageParagraph(p));
}

/* ==============================
   CALL PYTHON MODEL
   ============================== */
function analyzeSentimentBatch(paragraphs) {
  return new Promise((resolve, reject) => {
    const pythonScript = join(__dirname, 'sentiment_model.py');
    const python = spawn("py", ["-3", pythonScript], {
      env: {
        ...process.env,
        // Set BEFORE Python starts so model loading never writes to stdout
        HF_HUB_DISABLE_PROGRESS_BARS: '1',
        HF_HUB_DISABLE_IMPLICIT_TOKEN: '1',
        TRANSFORMERS_VERBOSITY: 'error',
        TOKENIZERS_PARALLELISM: 'false',
        PYTHONWARNINGS: 'ignore',
      }
    });

    let outputData = '';
    let errorData = '';

    python.stdout.on('data', (data) => {
      outputData += data.toString();
    });

    python.stderr.on('data', (data) => {
      errorData += data.toString();
    });

    python.on('close', (code) => {
      // Always log Python stderr so model errors are visible in Node console
      if (errorData) {
        console.error('[Python stderr]:', errorData);
      }
      if (code !== 0) {
        reject(new Error(`Sentiment analysis failed (exit ${code}): ${errorData}`));
      } else {
        try {
          // Strip warnings/progress bars printed before the JSON array
          const jsonStart = outputData.indexOf('[');
          const jsonEnd = outputData.lastIndexOf(']');
          if (jsonStart === -1 || jsonEnd === -1) {
            console.error('No JSON array found in Python output:', outputData);
            reject(new Error('No JSON array in Python output'));
            return;
          }
          const cleanJson = outputData.slice(jsonStart, jsonEnd + 1);
          const result = JSON.parse(cleanJson);
          resolve(result);
        } catch (e) {
          console.error("Invalid JSON from Python:", outputData);
          reject(new Error('Failed to parse sentiment result'));
        }
      }
    });

    python.stdin.write(JSON.stringify(paragraphs));
    python.stdin.end();
  });
}

/* ==============================
   OVERALL SENTIMENT
   ============================== */
function computeOverallSentiment(results) {
  let positiveScore = 0;
  let negativeScore = 0;

  results.forEach((r, index) => {
    const weight = index === 0 ? 1.5 : 1;

    if (r.sentiment === "Positive") {
      positiveScore += r.confidence * weight;
    } else if (r.sentiment === "Negative") {
      negativeScore += r.confidence * weight;
    }
  });

  const total = positiveScore + negativeScore;

  if (total === 0) return "Neutral";

  const positiveRatio = positiveScore / total;
  const negativeRatio = negativeScore / total;

  if (negativeRatio >= 0.6) return "Negative";
  if (positiveRatio >= 0.6) return "Positive";

  return "Neutral";
}

/* ==============================
   MAIN API
   ============================== */
app.post('/api/analyze', async (req, res) => {
  try {
    const { url } = req.body;
    if (!url) return res.status(400).json({ error: 'URL is required' });

    console.log('Fetching with browser:', url);

    const html = await fetchWithBrowser(url);
    const articleText = extractArticleText(html);

    if (!articleText || articleText.length < 100) {
      return res.status(400).json({ error: 'Insufficient article text' });
    }

    const paragraphs = splitIntoParagraphs(articleText);

    if (paragraphs.length === 0) {
      return res.status(400).json({ error: 'No meaningful article content found after filtering' });
    }

    const sentiments = await analyzeSentimentBatch(paragraphs);

    const analysisResults = paragraphs.map((paragraph, index) => ({
      text: paragraph,
      sentiment: sentiments[index]?.sentiment || "Neutral",
      confidence: sentiments[index]?.confidence || 0,
      probabilities: sentiments[index]?.probabilities || {
        Negative: 0,
        Neutral: 1,
        Positive: 0
      }
    }));

    const overallSentiment = computeOverallSentiment(analysisResults);

    const total = analysisResults.length || 1;

    // ── Count paragraphs per sentiment class ──
    const distribution = { Positive: 0, Negative: 0, Neutral: 0 };
    analysisResults.forEach(r => {
      if (distribution[r.sentiment] !== undefined) {
        distribution[r.sentiment]++;
      }
    });

    // ── Average confidence across all paragraphs ──
    const averageConfidence = analysisResults.reduce((sum, r) => sum + (r.confidence || 0), 0) / total;

    res.json({
      success: true,
      totalParagraphs: analysisResults.length,
      paragraphs: analysisResults,
      summary: {
        overall: overallSentiment,
        distribution,
        averageConfidence: parseFloat(averageConfidence.toFixed(4))
      }
    });

  } catch (error) {
    console.error('Server error:', error);
    res.status(500).json({ error: 'Internal server error' });
  }
});

/* ==============================
   START SERVER
   ============================== */
app.listen(PORT, () => {
  console.log(`🚀 Sentiment API running at http://localhost:${PORT}`);
});