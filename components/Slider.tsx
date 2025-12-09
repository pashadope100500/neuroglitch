import React from 'react';

interface SliderProps {
  label: string;
  value: number;
  onChange: (val: number) => void;
  min?: number;
  max?: number;
}

const Slider: React.FC<SliderProps> = ({ label, value, onChange, min = 0, max = 100 }) => {
  return (
    <div className="flex flex-col gap-2 w-full">
      <div className="flex justify-between items-end">
        <label className="text-xs uppercase font-mono tracking-widest text-gray-400">{label}</label>
        <span className="text-xs font-mono text-neon-blue">{value}%</span>
      </div>
      <div className="relative h-2 bg-gray-900 border border-gray-800 rounded-sm">
        <div 
          className="absolute h-full bg-neon-blue/80 shadow-[0_0_10px_rgba(0,243,255,0.4)]" 
          style={{ width: `${(value / max) * 100}%` }}
        />
        <input 
          type="range" 
          min={min} 
          max={max} 
          value={value} 
          onChange={(e) => onChange(Number(e.target.value))}
          className="absolute inset-0 w-full h-full opacity-0 cursor-pointer"
        />
      </div>
    </div>
  );
};

export default Slider;