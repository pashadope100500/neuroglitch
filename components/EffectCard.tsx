import React from 'react';
import { VideoEffect } from '../types';

interface EffectCardProps {
  effect: VideoEffect;
  isSelected: boolean;
  onClick: () => void;
}

const EffectCard: React.FC<EffectCardProps> = ({ effect, isSelected, onClick }) => {
  return (
    <div 
      onClick={onClick}
      className={`
        relative p-4 border cursor-pointer transition-all duration-300 flex flex-col gap-3 group
        ${isSelected 
          ? 'border-neon-blue bg-neon-blue/5 shadow-[0_0_20px_rgba(0,243,255,0.15)]' 
          : 'border-gray-800 hover:border-gray-500 bg-black'
        }
      `}
    >
      <div className="flex items-center justify-between">
        <h3 className={`font-mono text-sm font-bold uppercase ${isSelected ? 'text-neon-blue' : 'text-gray-300'}`}>
          {effect.name}
        </h3>
        {isSelected && <div className="w-2 h-2 bg-neon-blue rounded-full shadow-[0_0_5px_#00f3ff]"></div>}
      </div>
      
      <div className="h-24 w-full bg-gray-900 border border-gray-800 overflow-hidden relative flex items-center justify-center">
        {/* Abstract representation of the effect */}
        <div className={`w-12 h-12 transition-all duration-700 ${effect.thumbnailParams.shape} ${effect.thumbnailParams.color} opacity-70 group-hover:scale-110 group-hover:rotate-12 ${isSelected ? 'animate-pulse' : ''}`}></div>
        <div className="absolute inset-0 bg-[url('https://www.transparenttextures.com/patterns/carbon-fibre.png')] opacity-20"></div>
      </div>

      <p className="text-[10px] text-gray-500 leading-relaxed font-mono">
        {effect.description}
      </p>

      {/* Decorative corners */}
      <div className="absolute top-0 left-0 w-1 h-1 bg-current opacity-50"></div>
      <div className="absolute top-0 right-0 w-1 h-1 bg-current opacity-50"></div>
      <div className="absolute bottom-0 left-0 w-1 h-1 bg-current opacity-50"></div>
      <div className="absolute bottom-0 right-0 w-1 h-1 bg-current opacity-50"></div>
    </div>
  );
};

export default EffectCard;