import { useState } from 'react';
import { ChevronLeft, ChevronRight } from 'lucide-react';
import { StudyHeader } from '../components/StudyHeader';

interface AboutYouPageProps {
  participantId: string;
  initialAbout?: {
    role: string;
    yearOfTraining: string;
    glucoseReadFrequency: string;
  };
  submitting: boolean;
  onSubmit: (payload: {
    role: string;
    yearOfTraining: string;
    glucoseReadFrequency: string;
  }) => void;
  onBack?: () => void;
  error?: string | null;
}

const ROLE_OPTIONS = [
  'Final-year MBBS student',
  'Medical student',
  'Resident / Junior doctor',
  'Physician / Endocrinologist',
  'Nurse / Diabetes educator',
  'Health researcher / Other clinician',
  'Other',
];

const YEAR_OPTIONS = [
  'Student (Year 1–3)',
  'Student (Year 4+)',
  '1–2 years',
  '3–5 years',
  '6–10 years',
  'More than 10 years',
];

const FREQUENCY_OPTIONS = [
  'Every day',
  'A few times a week',
  'About once a month',
  'Rarely',
  'Never before this study',
];

export function AboutYouPage({
  participantId,
  initialAbout,
  submitting,
  onSubmit,
  onBack,
  error,
}: AboutYouPageProps) {
  const [role, setRole] = useState(initialAbout?.role ?? '');
  const [yearOfTraining, setYearOfTraining] = useState(initialAbout?.yearOfTraining ?? '');
  const [glucoseReadFrequency, setGlucoseReadFrequency] = useState(
    initialAbout?.glucoseReadFrequency ?? ''
  );

  const canSubmit = role && yearOfTraining && glucoseReadFrequency && !submitting;

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!canSubmit) return;
    onSubmit({ role, yearOfTraining, glucoseReadFrequency });
  };

  return (
    <div className="mx-auto w-full max-w-[700px] overflow-hidden rounded-xl border border-[#dce4e6] bg-white shadow-[0_2px_12px_rgba(16,42,46,0.06)]">
      <StudyHeader centerLabel="About you" participantId={participantId} />

      <form onSubmit={handleSubmit} className="p-4 sm:p-8">
        <h1 className="text-xl font-bold text-[#1c2b2d] sm:text-2xl">About you</h1>
        <p className="mt-1.5 text-[14.5px] text-[#55676b]">
          Three brief background questions. No name or personal contact details are collected.
        </p>

        <div className="mt-6 space-y-6">
          {/* Role */}
          <div>
            <label className="mb-2 block text-[14px] font-semibold text-[#1c2b2d]">
              1. What is your role?
            </label>
            <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
              {ROLE_OPTIONS.map((option) => (
                <button
                  key={option}
                  type="button"
                  onClick={() => setRole(option)}
                  className={`rounded-lg border px-3.5 py-2.5 text-left text-[13.5px] transition-all ${
                    role === option
                      ? 'border-[#0c7c73] bg-[#eaf5f4] font-semibold text-[#0c7c73]'
                      : 'border-[#d6e0e2] bg-white text-[#2f4145] hover:border-[#0c7c73]/60'
                  }`}
                >
                  {option}
                </button>
              ))}
            </div>
          </div>

          {/* Year of training */}
          <div>
            <label className="mb-2 block text-[14px] font-semibold text-[#1c2b2d]">
              2. Year of training or experience
            </label>
            <div className="grid grid-cols-1 gap-2 sm:grid-cols-2 md:grid-cols-3">
              {YEAR_OPTIONS.map((option) => (
                <button
                  key={option}
                  type="button"
                  onClick={() => setYearOfTraining(option)}
                  className={`rounded-lg border px-3.5 py-2.5 text-left text-[13.5px] transition-all ${
                    yearOfTraining === option
                      ? 'border-[#0c7c73] bg-[#eaf5f4] font-semibold text-[#0c7c73]'
                      : 'border-[#d6e0e2] bg-white text-[#2f4145] hover:border-[#0c7c73]/60'
                  }`}
                >
                  {option}
                </button>
              ))}
            </div>
          </div>

          {/* Glucose frequency */}
          <div>
            <label className="mb-2 block text-[14px] font-semibold text-[#1c2b2d]">
              3. How often do you read glucose data?
            </label>
            <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
              {FREQUENCY_OPTIONS.map((option) => (
                <button
                  key={option}
                  type="button"
                  onClick={() => setGlucoseReadFrequency(option)}
                  className={`rounded-lg border px-3.5 py-2.5 text-left text-[13.5px] transition-all ${
                    glucoseReadFrequency === option
                      ? 'border-[#0c7c73] bg-[#eaf5f4] font-semibold text-[#0c7c73]'
                      : 'border-[#d6e0e2] bg-white text-[#2f4145] hover:border-[#0c7c73]/60'
                  }`}
                >
                  {option}
                </button>
              ))}
            </div>
          </div>
        </div>

        {error && (
          <p className="mt-4 rounded-md bg-red-50 px-3 py-2 text-[13px] text-red-700">{error}</p>
        )}

        <div className="mt-7 flex flex-col-reverse gap-3 border-t border-[#eef2f3] pt-5 sm:flex-row sm:items-center sm:justify-between">
          {onBack ? (
            <button
              type="button"
              disabled={submitting}
              onClick={onBack}
              className="inline-flex min-h-[44px] w-full items-center justify-center gap-1.5 rounded-md border border-[#c5d0d3] bg-white px-5 py-2.5 text-[14px] font-semibold text-[#283a3d] transition-all hover:border-[#0c7c73] hover:text-[#0c7c73] disabled:opacity-50 sm:w-auto"
            >
              <ChevronLeft className="h-4 w-4" />
              Back
            </button>
          ) : (
            <div />
          )}

          <button
            type="submit"
            disabled={!canSubmit}
            className={`inline-flex min-h-[44px] w-full items-center justify-center gap-1.5 rounded-md px-6 py-2.5 text-[14.5px] font-semibold transition-all sm:w-auto ${
              canSubmit
                ? 'bg-[#0c7c73] text-white hover:bg-[#09615a]'
                : 'cursor-not-allowed bg-[#c1ccd0] text-[#4c5c61]'
            }`}
          >
            {submitting ? 'Saving…' : 'Continue'}
            {!submitting && <ChevronRight className="h-4 w-4" />}
          </button>
        </div>
      </form>
    </div>
  );
}
