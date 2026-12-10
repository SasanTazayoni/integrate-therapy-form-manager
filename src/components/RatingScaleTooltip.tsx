import { useState, useRef, useEffect, useId } from "react";
import { Info, X } from "lucide-react";

type RatingScaleTooltipProps = {
  title: string;
  items: string[];
};

const RatingScaleTooltip = ({ title, items }: RatingScaleTooltipProps) => {
  const [open, setOpen] = useState(false);
  const tooltipRef = useRef<HTMLDivElement>(null);
  const buttonRef = useRef<HTMLButtonElement>(null);
  const panelId = useId();
  const titleId = useId();

  const close = () => {
    setOpen(false);
    buttonRef.current?.focus();
  };

  useEffect(() => {
    const handleClickOutside = (event: MouseEvent) => {
      if (
        open &&
        tooltipRef.current &&
        !tooltipRef.current.contains(event.target as Node) &&
        buttonRef.current &&
        !buttonRef.current.contains(event.target as Node)
      ) {
        setOpen(false);
      }
    };

    const handleEscape = (event: KeyboardEvent) => {
      if (open && event.key === "Escape") {
        setOpen(false);
        buttonRef.current?.focus();
      }
    };

    document.addEventListener("mousedown", handleClickOutside);
    document.addEventListener("keydown", handleEscape);
    return () => {
      document.removeEventListener("mousedown", handleClickOutside);
      document.removeEventListener("keydown", handleEscape);
    };
  }, [open]);

  return (
    <>
      <button
        ref={buttonRef}
        type="button"
        onClick={() => setOpen((previous) => !previous)}
        className="fixed top-2 right-2 sm:top-4 sm:right-4 z-50 p-1 sm:p-1.5 rounded-full bg-blue-600 text-white shadow-lg hover:bg-blue-700 focus-visible:outline-3 focus-visible:outline-offset-2 focus-visible:outline-blue-900 cursor-pointer"
        aria-label={`Show ${title}`}
        aria-expanded={open}
        aria-controls={panelId}
      >
        <Info className="w-5 h-5 sm:w-7 sm:h-7" />
      </button>

      {open && (
        <div
          ref={tooltipRef}
          id={panelId}
          role="region"
          aria-labelledby={titleId}
          className="fixed top-9 sm:top-14 right-2 sm:right-4 z-50 w-48 sm:w-64 p-2 sm:p-4 bg-white border-2 border-gray-400 rounded-lg shadow-lg text-xs sm:text-sm"
        >
          <div className="flex justify-between items-start mb-2">
            <p id={titleId} className="font-bold text-sm sm:text-base">{title}</p>
            <button
              type="button"
              onClick={close}
              className="text-gray-600 hover:text-gray-800 cursor-pointer"
              aria-label="Close"
            >
              <X className="w-5 h-5 sm:w-5 sm:h-5" />
            </button>
          </div>
          <ul className="list-none space-y-1">
            {items.map((item, index) => (
              <li key={index}>{item}</li>
            ))}
          </ul>
        </div>
      )}
    </>
  );
};

export default RatingScaleTooltip;
