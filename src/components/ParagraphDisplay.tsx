import { ParagraphAnalysis } from '../types';

interface ParagraphDisplayProps {
  paragraph: ParagraphAnalysis;
  index: number;
}

export default function ParagraphDisplay({ paragraph, index }: ParagraphDisplayProps) {
  const getSentimentStyles = (sentiment: string) => {
    switch (sentiment) {
      case 'Positive':
        return {
          border: 'border-l-4 border-green-500',
          bg: 'bg-green-50',
          badge: 'bg-green-100 text-green-800',
          underline: 'decoration-green-500'
        };
      case 'Negative':
        return {
          border: 'border-l-4 border-red-500',
          bg: 'bg-red-50',
          badge: 'bg-red-100 text-red-800',
          underline: 'decoration-red-500'
        };
      default:
        return {
          border: 'border-l-4 border-gray-400',
          bg: 'bg-gray-50',
          badge: 'bg-gray-100 text-gray-800',
          underline: 'decoration-gray-400'
        };
    }
  };

  const styles = getSentimentStyles(paragraph.sentiment);
  const confidencePercent = (paragraph.confidence * 100).toFixed(0);

  return (
    <div className={`${styles.border} ${styles.bg} rounded-r-lg p-5 transition hover:shadow-md`}>
      <div className="flex items-start justify-between mb-3">
        <span className="text-sm font-semibold text-gray-600">Paragraph {index + 1}</span>
        <span className={`${styles.badge} px-3 py-1 rounded-full text-xs font-medium`}>
          {paragraph.sentiment} ({confidencePercent}%)
        </span>
      </div>
      <p className={`text-gray-800 leading-relaxed underline ${styles.underline} decoration-2 underline-offset-4`}>
        {paragraph.text}
      </p>
    </div>
  );
}
