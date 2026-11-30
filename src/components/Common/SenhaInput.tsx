'use client';

import { useState, type InputHTMLAttributes } from 'react';
import { Eye, EyeOff } from 'lucide-react';

/** Campo de senha com o olho para ver o que se escreve. Usa-se como um <input>; `wrapClass` dá a largura ao campo. */
export default function SenhaInput({ className = '', wrapClass = '', ...rest }: InputHTMLAttributes<HTMLInputElement> & { wrapClass?: string }) {
  const [ver, setVer] = useState(false);
  return (
    <span className={`relative block ${wrapClass}`}>
      <input {...rest} type={ver ? 'text' : 'password'} className={`${className} pr-10`} />
      <button
        type="button"
        onClick={() => setVer((v) => !v)}
        aria-label={ver ? 'Ocultar palavra-passe' : 'Mostrar palavra-passe'}
        className="absolute right-3 top-1/2 -translate-y-1/2 text-gray-400 hover:text-gray-600"
      >
        {ver ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
      </button>
    </span>
  );
}
