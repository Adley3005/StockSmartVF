import React from 'react';

/** Pantalla de espera con el logo, mientras se abre la sesión o llegan los datos. */
export const LoadingScreen: React.FC<{ message: string; detail?: string }> = ({ message, detail }) => (
  <div className="min-h-screen bg-crema flex flex-col items-center justify-center gap-4 p-6 text-center" role="status">
    <img src="/logo-toldo.svg" alt="" className="w-20 h-20 animate-pulse" />
    <p className="font-display text-2xl text-espresso">{message}</p>
    {detail && <p className="text-[15px] text-slate-600 max-w-xs">{detail}</p>}
  </div>
);
