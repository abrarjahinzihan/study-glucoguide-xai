interface StudyHeaderProps {
  centerLabel?: string;
  participantId?: string;
  rightSlot?: React.ReactNode;
}

export function StudyHeader({ centerLabel, participantId, rightSlot }: StudyHeaderProps) {
  return (
    <div className="flex flex-wrap items-center justify-between gap-x-3 gap-y-1 border-b border-[#e6ecef] px-4 py-2.5 text-[12px] text-[#6d7d81] sm:px-6 sm:py-3 sm:text-[13px]">
      <div className="flex flex-wrap items-center gap-x-2 gap-y-0.5">
        <span className="font-semibold text-[#3f5256]">study.glucoguide-xai</span>
        {centerLabel && (
          <>
            <span className="text-[#c5d0d3]">|</span>
            <span className="text-[#5d6f73]">{centerLabel}</span>
          </>
        )}
        {participantId && (
          <>
            <span className="text-[#c5d0d3]">·</span>
            <span className="text-[#5d6f73]">Participant {participantId}</span>
          </>
        )}
      </div>
      {rightSlot && <div className="flex items-center gap-2">{rightSlot}</div>}
    </div>
  );
}
