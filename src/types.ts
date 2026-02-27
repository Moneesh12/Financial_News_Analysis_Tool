export interface ParagraphAnalysis {
  text: string;
  sentiment: 'Positive' | 'Negative' | 'Neutral';
  confidence: number;
}

export interface AnalysisResult {
  success: boolean;
  url: string;
  totalParagraphs: number;
  paragraphs: ParagraphAnalysis[];
  summary: {
    overall: 'Positive' | 'Negative' | 'Neutral';
    distribution: {
      Positive: number;
      Negative: number;
      Neutral: number;
    };
    averageConfidence: number;
  };
}

export interface ApiError {
  error: string;
}
