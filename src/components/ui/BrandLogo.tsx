import React, { useState } from 'react';
import { Fuel } from 'lucide-react';

interface BrandLogoProps {
  collapsed?: boolean;
  darkSurface?: boolean;
}

export const BrandLogo: React.FC<BrandLogoProps> = ({ collapsed = false, darkSurface = false }) => {
  const [imgFailed, setImgFailed] = useState(false);

  return (
    <div className="flex items-center gap-2.5 select-none min-w-0">
      {!imgFailed ? (
        <img
          src="https://www.legendaryone.in/logo.png"
          alt="Legendary One"
          onError={() => setImgFailed(true)}
          className="h-8 w-8 rounded-md object-contain bg-white/95 p-0.5 shrink-0 ring-1 ring-black/10"
        />
      ) : (
        <div className="h-8 w-8 rounded-md bg-amberfuel-500 text-graphite-950 flex items-center justify-center shrink-0 font-bold">
          <Fuel className="h-4.5 w-4.5" />
        </div>
      )}
      {!collapsed && (
        <div className="flex flex-col leading-tight min-w-0">
          <span
            className={`font-semibold tracking-tight text-sm truncate ${
              darkSurface ? 'text-white' : 'text-graphite-900 dark:text-white'
            }`}
          >
            LEO FuelMax
          </span>
          <span
            className={`text-[10px] tracking-wide truncate ${
              darkSurface ? 'text-graphite-400' : 'text-graphite-500 dark:text-graphite-400'
            }`}
          >
            Station Operations
          </span>
        </div>
      )}
    </div>
  );
};
