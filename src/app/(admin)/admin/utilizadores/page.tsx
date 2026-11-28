'use client';

import React, { useState, useEffect } from 'react';
import Link from 'next/link';
import { Shield } from 'lucide-react';
import { SkeletonTableRow } from '@/components/Admin/Skeleton';
import Avatar from '@/components/Avatar';
import ConfigNote from '@/components/Admin/ConfigNote';

interface UserItem {
  id: string;
  username: string;
  name: string;
  email: string;
  role: string;
  articles: number;
  avatar?: string;
  colunista?: boolean;
  editor?: boolean;
  isAdmin?: boolean;
  displayNameType?: string;
  alcunha?: string;
  firstName?: string;
  lastName?: string;
  bio?: string;
  website?: string;
}

const ROLES = ['Administrador', 'Editor', 'Actor', 'Subscritor', 'Contribuidor', 'Colunista'];

/** Tem este nível? Colunista conta tanto o papel Colunista como o segundo nível somado a outro papel (ex.: Editor e colunista). */
const hasLevel = (u: { role: string; colunista?: boolean; editor?: boolean }, level: string) =>
  u.role === level || (level === 'Colunista' && u.colunista === true) || (level === 'Editor' && u.editor === true);

export default function UsersAdminPage() {
  const [users, setUsers] = useState<UserItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [filter, setFilter] = useState('Todos');
  const [searchQuery, setSearchQuery] = useState('');
  const [deletingId, setDeletingId] = useState<string | null>(null);

  const loadUsers = async () => {
    setLoading(true);
    try {
      const res = await fetch('/api/admin/users/list');
      const data = await res.json();
      if (!res.ok) throw new Error(data.error);
      setUsers(data.users || []);
    } catch (err: any) {
      console.error('Erro ao carregar utilizadores:', err.message);
    } finally {
      setLoading(false);
    }
  };

  React.useEffect(() => {
    loadUsers();
  }, []);

  const filteredUsers = users.filter(user => {
    const matchesRole = filter === 'Todos' || hasLevel(user, filter);
    const matchesSearch = user.username.toLowerCase().includes(searchQuery.toLowerCase()) ||
                          user.email.toLowerCase().includes(searchQuery.toLowerCase());
    return matchesRole && matchesSearch;
  });

  const getRoleCount = (role: string) => {
    if (role === 'Todos') return users.length;
    return users.filter(u => hasLevel(u, role)).length;
  };

  const handleDelete = async (user: UserItem) => {
    if (!confirm(`Tem a certeza que deseja eliminar o utilizador "${user.username}"? Esta ação não pode ser revertida.`)) return;
    setDeletingId(user.id);
    try {
      const res = await fetch('/api/admin/users/delete', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ id: user.id }),
      });
      if (!res.ok) {
        const err = await res.json();
        throw new Error(err.error);
      }
      setUsers(prev => prev.filter(u => u.id !== user.id));
    } catch (err: any) {
      alert('Erro ao eliminar utilizador: ' + err.message);
    } finally {
      setDeletingId(null);
    }
  };

  const handleResetPassword = async (user: UserItem) => {
    if (!confirm(`Enviar email de reposição de senha para "${user.email}"?`)) return;
    try {
      const res = await fetch('/api/admin/users/reset-password', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ email: user.email }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error);
      alert(data.message);
    } catch (err: any) {
      alert('Erro: ' + err.message);
    }
  };

  return (
    <div className="p-4 sm:p-6 text-[#2c3338]">
      <div className="flex flex-wrap items-center gap-x-4 gap-y-2 mb-6">
        <h1 className="text-[23px] font-normal text-[#1d2327]">Utilizadores</h1>
        <Link
          href="/admin/utilizadores/novo"
          className="px-3 py-1 bg-white border border-[#047857] text-[#047857] rounded-[3px] text-sm font-semibold hover:bg-[#f6f7f7] transition-all"
        >
          Adicionar utilizador
        </Link>
      </div>

      <ConfigNote area="utilizadores" />

      {/* Tabs / Filtros */}
      <div className="flex flex-wrap items-center gap-x-3 gap-y-2 mb-4 text-[13px]">
        {['Todos', ...ROLES].map((role) => {
          const count = getRoleCount(role);
          if (count === 0 && role !== 'Todos') return null;
          return (
            <button
              key={role}
              onClick={() => setFilter(role)}
              className={`hover:text-[#047857] transition-colors ${filter === role ? 'font-bold text-black' : 'text-[#047857]'}`}
            >
              {role} <span className="text-gray-400 font-normal">({count})</span>
            </button>
          );
        })}
      </div>

      {/* Barra de ferramentas */}
      <div className="flex flex-wrap items-center justify-between gap-4 md:flex-nowrap md:gap-2 min-[1500px]:gap-4 mb-4">
        <div className="flex flex-wrap items-center gap-2 md:min-w-0 md:flex-nowrap md:gap-1.5 min-[1500px]:gap-2 max-md:grid max-md:w-full max-md:grid-cols-[minmax(0,1fr)_auto]">
          <select className="h-8 md:w-40 md:min-w-0 md:text-[12px] min-[1500px]:w-auto min-[1500px]:text-sm max-md:w-full max-md:min-w-0 border-[#ccd0d4] rounded-[3px] text-sm bg-white px-2 outline-none focus:border-[#047857]">
            <option>Ações por lotes</option>
            <option>Eliminar</option>
            <option>Enviar reposição de palavra-passe</option>
          </select>
          <button className="h-8 px-3 border border-[#ccd0d4] rounded-[3px] bg-white text-sm md:px-2 md:text-[12px] min-[1500px]:px-3 min-[1500px]:text-sm max-md:h-11 font-semibold hover:bg-[#f6f7f7]">Aplicar</button>
          <select className="h-8 md:w-40 md:min-w-0 md:text-[12px] min-[1500px]:w-auto min-[1500px]:text-sm max-md:w-full max-md:min-w-0 border-[#ccd0d4] rounded-[3px] text-sm bg-white px-2 outline-none focus:border-[#047857] ml-2 md:ml-0 min-[1500px]:ml-2 max-md:ml-0">
            <option>Mudar papel para...</option>
            {ROLES.map(r => <option key={r} value={r}>{r}</option>)}
          </select>
          <button className="h-8 px-3 border border-[#ccd0d4] rounded-[3px] bg-white text-sm md:px-2 md:text-[12px] min-[1500px]:px-3 min-[1500px]:text-sm max-md:h-11 font-semibold hover:bg-[#f6f7f7]">Alterar</button>
        </div>
        <div className="flex items-center gap-1 md:shrink-0 max-md:w-full">
          <input
            type="text"
            placeholder="Pesquisar utilizadores"
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            className="h-8 pl-3 pr-2 border border-[#ccd0d4] rounded-l-[3px] text-sm outline-none focus:border-[#047857] w-48 md:w-36 md:text-[12px] min-[1500px]:w-48 min-[1500px]:text-sm max-md:h-11 max-md:w-full max-md:min-w-0 max-md:flex-1"
          />
          <button className="h-8 px-3 border border-[#ccd0d4] border-l-0 bg-white text-[#047857] hover:bg-[#f6f7f7] rounded-r-[3px] text-sm font-semibold md:px-2 md:text-[12px] min-[1500px]:px-3 min-[1500px]:text-sm max-md:h-11 max-md:shrink-0 max-md:px-2">
            Pesquisar
          </button>
        </div>
      </div>

      {/* Tabela */}
      <div className="bg-white border border-[#ccd0d4] rounded-[3px] overflow-x-auto">
        <table className="w-full border-collapse text-[13px] md:whitespace-nowrap">
          <thead>
            <tr className="bg-white text-left font-bold border-b border-[#ccd0d4] text-[#2c3338]">
              <th className="p-3 w-10 text-center"><input type="checkbox" /></th>
              <th className="p-3">Nome de utilizador</th>
              <th className="p-3">Nome</th>
              <th className="p-3">Alcunha</th>
              <th className="p-3">E-mail</th>
              <th className="p-3">Papel</th>
              <th className="p-3 text-center">Artigos</th>
            </tr>
          </thead>
          <tbody>
            {loading ? (
              <SkeletonTableRow columns={6} />
            ) : filteredUsers.length === 0 ? (
              <tr><td colSpan={6} className="p-10 text-center text-gray-500">Nenhum utilizador encontrado.</td></tr>
            ) : (
              filteredUsers.map((user, idx) => (
                <tr key={user.id} className={`group border-b border-[#f0f0f1] hover:bg-[#f6f7f7] ${idx % 2 === 0 ? 'bg-white' : 'bg-[#f9f9f9]'}`}>
                  <td className="p-3 text-center"><input type="checkbox" /></td>
                  <td className="p-3">
                    <div className="flex items-center gap-3">
                      <Avatar
                        src={user.avatar}
                        name={[user.firstName, user.lastName].filter(Boolean).join(' ') || user.name || user.username}
                        className="w-10 h-10 shrink-0 rounded-full shadow-sm border border-gray-100 object-cover"
                        initialsClassName="bg-[#f0f0f1] text-[13px] text-[#50575e]"
                      />
                      <div className="flex flex-col">
                        <Link href={`/admin/utilizadores/editar/${user.id}`} className="text-[#047857] font-bold text-[14px] hover:text-[#065f46]">
                          {user.username}
                        </Link>
                        {/* Hover actions (visible on row hover) */}
                        <div className="flex items-center gap-2 opacity-0 group-hover:opacity-100 transition-opacity text-[11px] font-medium mt-1">
                          <Link href={`/admin/utilizadores/editar/${user.id}`} className="text-[#047857] hover:text-[#065f46]">Editar</Link>
                          <span className="text-gray-300">|</span>
                          <Link href={`/admin/utilizadores/ver/${user.id}`} className="text-[#047857] hover:text-[#065f46]">Ver</Link>
                          {!user.isAdmin && (
                            <>
                              <span className="text-gray-300">|</span>
                              <button
                                onClick={() => handleDelete(user)}
                                disabled={deletingId === user.id}
                                className="text-[#d63638] hover:text-red-700 disabled:opacity-50"
                              >
                                {deletingId === user.id ? 'A eliminar...' : 'Eliminar'}
                              </button>
                            </>
                          )}
                          <span className="text-gray-300">|</span>
                          <button
                            onClick={() => handleResetPassword(user)}
                            className="text-[#047857] hover:text-[#065f46]"
                          >
                            Enviar reposição de senha
                          </button>
                        </div>
                      </div>
                    </div>
                  </td>
                  <td className="p-3 text-[#50575e]">{user.name}</td>
                  <td className="p-3 text-[#50575e]">{user.alcunha || '—'}</td>
                  <td className="p-3">
                    <a href={`mailto:${user.email}`} className="text-[#047857] hover:underline">{user.email}</a>
                  </td>
                  <td className="p-3 text-[#50575e]">{user.role === 'Colunista' && user.editor ? 'Colunista e Editor' : user.colunista && user.role !== 'Colunista' ? `${user.role} e Colunista` : user.role}</td>
                  <td className="p-3 text-center">
                    <Link href={`/admin/noticias?autor=${user.username}`} className="text-[#047857] font-bold hover:underline">
                      {user.articles}
                    </Link>
                  </td>
                </tr>
              ))
            )}
          </tbody>
        </table>
      </div>

      {!loading && (
        <div className="mt-4 text-[13px] text-[#50575e]">
          {filteredUsers.length} itens
        </div>
      )}
    </div>
  );
}
