import { AnalysisResult } from '../types';
import { TrendingUp, TrendingDown, Minus, BarChart3 } from 'lucide-react';

interface SummaryChartProps {
  result: AnalysisResult;
}

export default function SummaryChart({ result }: SummaryChartProps) {
  const { summary } = result;
  const total = result.totalParagraphs;

  const getPercentage = (count: number) => ((count / total) * 100).toFixed(1);

  const getOverallIcon = () => {
    switch (summary.overall) {
      case 'Positive':
        return <TrendingUp className="w-8 h-8 text-green-600" />;
      case 'Negative':
        return <TrendingDown className="w-8 h-8 text-red-600" />;
      default:
        return <Minus className="w-8 h-8 text-gray-600" />;
    }
  };

  const getOverallColor = () => {
    switch (summary.overall) {
      case 'Positive':
        return 'text-green-600';
      case 'Negative':
        return 'text-red-600';
      default:
        return 'text-gray-600';
    }
  };

  const getMarketTone = () => {
    const positiveRatio = summary.distribution.Positive / total;
    const negativeRatio = summary.distribution.Negative / total;

    if (positiveRatio > 0.6) return 'Strongly optimistic market sentiment';
    if (positiveRatio > 0.4) return 'Moderately positive market tone';
    if (negativeRatio > 0.6) return 'Market tone is largely negative';
    if (negativeRatio > 0.4) return 'Cautiously bearish outlook';
    return 'Balanced and neutral market perspective';
  };

  return (
    <div className="bg-white rounded-lg shadow-md p-8 w-full max-w-3xl">
      <div className="flex items-center gap-3 mb-6">
        <div className="p-3 bg-blue-100 rounded-lg">
          <BarChart3 className="w-6 h-6 text-blue-600" />
        </div>
        <h2 className="text-2xl font-bold text-gray-900">Analysis Summary</h2>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-2 gap-6 mb-6">
        <div className="bg-gradient-to-br from-blue-50 to-blue-100 rounded-lg p-6">
          <div className="flex items-center gap-4">
            {getOverallIcon()}
            <div>
              <p className="text-sm text-gray-600 font-medium">Overall Sentiment</p>
              <p className={`text-3xl font-bold ${getOverallColor()}`}>{summary.overall}</p>
            </div>
          </div>
        </div>

        <div className="bg-gradient-to-br from-purple-50 to-purple-100 rounded-lg p-6">
          <div className="flex items-center gap-4">
            <div className="p-3 bg-white rounded-full">
              <span className="text-2xl font-bold text-purple-600">{total}</span>
            </div>
            <div>
              <p className="text-sm text-gray-600 font-medium">Paragraphs Analyzed</p>
              <p className="text-lg text-gray-800">{(summary.averageConfidence * 100).toFixed(1)}% avg confidence</p>
            </div>
          </div>
        </div>
      </div>

      <div className="mb-6">
        <h3 className="text-lg font-semibold text-gray-900 mb-4">Sentiment Distribution</h3>
        <div className="space-y-3">
          <div>
            <div className="flex justify-between mb-1">
              <span className="text-sm font-medium text-green-700">Positive</span>
              <span className="text-sm font-bold text-green-700">
                {summary.distribution.Positive} ({getPercentage(summary.distribution.Positive)}%)
              </span>
            </div>
            <div className="w-full bg-gray-200 rounded-full h-3">
              <div
                className="bg-green-500 h-3 rounded-full transition-all duration-500"
                style={{ width: `${getPercentage(summary.distribution.Positive)}%` }}
              />
            </div>
          </div>

          <div>
            <div className="flex justify-between mb-1">
              <span className="text-sm font-medium text-red-700">Negative</span>
              <span className="text-sm font-bold text-red-700">
                {summary.distribution.Negative} ({getPercentage(summary.distribution.Negative)}%)
              </span>
            </div>
            <div className="w-full bg-gray-200 rounded-full h-3">
              <div
                className="bg-red-500 h-3 rounded-full transition-all duration-500"
                style={{ width: `${getPercentage(summary.distribution.Negative)}%` }}
              />
            </div>
          </div>

          <div>
            <div className="flex justify-between mb-1">
              <span className="text-sm font-medium text-gray-700">Neutral</span>
              <span className="text-sm font-bold text-gray-700">
                {summary.distribution.Neutral} ({getPercentage(summary.distribution.Neutral)}%)
              </span>
            </div>
            <div className="w-full bg-gray-200 rounded-full h-3">
              <div
                className="bg-gray-400 h-3 rounded-full transition-all duration-500"
                style={{ width: `${getPercentage(summary.distribution.Neutral)}%` }}
              />
            </div>
          </div>
        </div>
      </div>

      <div className="bg-blue-50 border-l-4 border-blue-500 p-4 rounded-r-lg">
        <p className="text-sm font-medium text-blue-900">
          {getMarketTone()}
        </p>
      </div>
    </div>
  );
}
