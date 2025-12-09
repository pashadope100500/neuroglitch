
import React from 'react';

interface ColorPickerProps {
  selectedColor: string;
  onChange: (color: string) => void;
}

const PRESET_COLORS = [
  '#00f3ff', // Neon Blue
  '#ff00ff', // Neon Pink
  '#00ff00', // Neon Green
  '#ffff00', // Neon Yellow
  '#ff0000', // Red
  '#ffffff', // White
  '#000000', // Black
];

const ColorPicker: React.FC<ColorPickerProps> = ({ selectedColor, onChange }) => {
  return (
    <div className="flex flex-col gap-3 w-full animate-[fadeIn_0.3s_ease-out]">
      <div className="flex justify-between items-end">
        <label className="text-xs uppercase font-mono tracking-widest text-gray-400">Effect Color</label>
        <span className="text-xs font-mono" style={{ color: selectedColor }}>{selectedColor.toUpperCase()}</span>
      </div>
      
      <div className="flex flex-wrap items-center gap-2">
        {/* Custom Color Input */}
        <div className="relative w-8 h-8 overflow-hidden rounded-full border border-gray-600 shadow-sm hover:border-white transition-colors group cursor-pointer">
           <input 
            type="color" 
            value={selectedColor} 
            onChange={(e) => onChange(e.target.value)}
            className="absolute -top-[50%] -left-[50%] w-[200%] h-[200%] p-0 m-0 cursor-pointer border-none opacity-0"
           />
           <div 
             className="w-full h-full rounded-full"
             style={{ backgroundColor: selectedColor }}
           ></div>
           
             {/* Icon overlay for visual hint */}
            <div className="absolute inset-0 flex items-center justify-center pointer-events-none text-black/50 opacity-0 group-hover:opacity-100 transition-opacity">
                <svg className="w-4 h-4" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 4v16m8-8H4" />
                </svg>
            </div>
        </div>

        {/* Presets */}
        {PRESET_COLORS.map(color => (
          <button
            key={color}
            onClick={() => onChange(color)}
            className={`
              w-6 h-6 rounded-full border transition-all duration-200
              ${selectedColor.toLowerCase() === color.toLowerCase()
                ? 'border-white scale-110 shadow-[0_0_10px_currentColor]' 
                : 'border-transparent hover:border-gray-500 hover:scale-105'
              }
            `}
            style={{ backgroundColor: color, color: color }}
            aria-label={`Select color ${color}`}
            title={color}
          />
        ))}
      </div>
    </div>
  );
};

export default ColorPicker;
