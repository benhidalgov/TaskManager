import { useEffect, useState } from "react";
// Importación corregida: DragDropContext es valor, DropResult es tipo
import { DragDropContext, type DropResult } from "@hello-pangea/dnd"; 
import type { Column as ColumnType, Id, Task, Tag } from "./types";
import { useKanbanStore } from "./store";
import Column from "./componentes/Column"; 
import Login from "./componentes/login";
import ToastContainer from "./componentes/ToastContainer";
import FloatingActionButton from "./componentes/FloatingActionButton";
import AdminPanel from "./componentes/AdminPanel";
import TaskDetailModal from "./componentes/TaskDetailModal";
import { supabase } from "./supabase";

function App() {
  const { columns, tasks, moveTask, fetchTasks, fetchProfiles, profiles, tags, fetchTags } = useKanbanStore();
  const [session, setSession] = useState<any>(null);
  const [authLoading, setAuthLoading] = useState(true);
  const [showAdminPanel, setShowAdminPanel] = useState(false);
  const [searchQuery, setSearchQuery] = useState("");
  const [priorityFilter, setPriorityFilter] = useState("all");
  const [selectedTags, setSelectedTags] = useState<string[]>([]);
  const [showTagFilter, setShowTagFilter] = useState(false);

  const isAdmin = session && profiles.find(p => p.email === session.user.email)?.role === 'admin';

  // 1. Efecto para manejar la sesión
  useEffect(() => {
    supabase.auth.getSession().then(({ data: { session } }) => {
      setSession(session);
      setAuthLoading(false);
      if (session) {
        fetchTasks();
        fetchProfiles();
        fetchTags();
      }
    });

    const {
      data: { subscription },
    } = supabase.auth.onAuthStateChange((_event, session) => {
      setSession(session);
      if (session) {
        fetchTasks();
        fetchProfiles();
        fetchTags();
      }
    });

    return () => subscription.unsubscribe();
  }, []);

  const onDragEnd = (result: DropResult) => {
    const { destination, source, draggableId } = result;
    if (!destination) return;
    if (
      destination.droppableId === source.droppableId &&
      destination.index === source.index
    ) return;

    moveTask(
      draggableId,
      source.droppableId,
      destination.droppableId,
      source.index,
      destination.index
    );
  };

  const handleLogout = async () => {
    await supabase.auth.signOut();
    useKanbanStore.setState({ tasks: [] });
  };

  // Get user initials for avatar
  const getUserInitials = (email: string) => {
    return email
      .split('@')[0]
      .split('.')
      .map(part => part[0])
      .join('')
      .toUpperCase()
      .slice(0, 2);
  };

  // Get task statistics
  const getTaskStats = () => {
    const total = tasks.length;
    const completed = tasks.filter(t => t.columnId === 'col-3').length;
    const inProgress = tasks.filter(t => t.columnId === 'col-2').length;
    const pending = tasks.filter(t => t.columnId === 'col-1').length;
    return { total, completed, inProgress, pending };
  };

  const stats = getTaskStats();

  // Loading state
  if (authLoading) return (
    <div className="min-h-screen bg-dark-bg flex items-center justify-center">
      <div className="flex flex-col items-center gap-4">
        <div className="w-12 h-12 border-4 border-dark-border border-t-brand rounded-full animate-spin shadow-neon" />
        <p className="text-brand font-medium animate-pulse">Cargando...</p>
      </div>
    </div>
  );
  
  if (!session) return <Login />;

  return (
    <div className="min-h-screen bg-dark-bg flex flex-col font-sans text-text-primary selection:bg-brand/30">
      {/* Toast Notifications */}
      <ToastContainer />
      <TaskDetailModal />

      {/* Enhanced Navbar */}
      <nav className="glass-dark sticky top-0 z-40 border-b border-dark-border/50">
        <div className="max-w-[1920px] mx-auto px-6 md:px-8 relative">
          <div className="flex items-center justify-between h-20">
            {/* Left: Logo & Stats */}
            <div className="flex items-center gap-8">
              {/* Logo - Simplified */}
              <div className="flex items-center gap-3 group cursor-pointer">
                <div className="w-10 h-10 bg-gradient-brand rounded-xl flex items-center justify-center shadow-neon group-hover:shadow-neon-hover transition-all duration-300">
                  <svg className="w-6 h-6 text-white" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2.5} d="M13 10V3L4 14h7v7l9-11h-7z" />
                  </svg>
                </div>
                <div>
                  <h1 className="text-2xl font-bold tracking-tight text-white">
                    Neon<span className="text-transparent bg-clip-text bg-gradient-brand">Board</span>
                  </h1>
                </div>
              </div>

              {/* Stats - Hidden on mobile */}
              <div className="hidden lg:flex items-center gap-6 ml-6 pl-8 border-l border-dark-border/50">
                <div className="flex items-center gap-2">
                  <div className="w-2 h-2 rounded-full bg-zinc-600 shadow-[0_0_10px_rgba(82,82,91,0.5)]"></div>
                  <span className="text-sm text-text-secondary">
                    <span className="font-semibold text-white">{stats.pending}</span> Pendientes
                  </span>
                </div>
                <div className="flex items-center gap-2">
                  <div className="w-2 h-2 rounded-full bg-brand shadow-neon"></div>
                  <span className="text-sm text-text-secondary">
                    <span className="font-semibold text-white">{stats.inProgress}</span> En Progreso
                  </span>
                </div>
                <div className="flex items-center gap-2">
                  <div className="w-2 h-2 rounded-full bg-accent shadow-[0_0_10px_rgba(217,70,239,0.5)]"></div>
                  <span className="text-sm text-text-secondary">
                    <span className="font-semibold text-white">{stats.completed}</span> Completadas
                  </span>
                </div>
              </div>


            </div>





            {/* Center: Create Task Button (Desktop) */}
            <div className="absolute left-1/2 top-1/2 -translate-x-1/2 -translate-y-1/2 hidden md:block">
              <FloatingActionButton 
                isAdmin={!!isAdmin}
                onCreateTask={(content, priority, columnId) => {
                  useKanbanStore.getState().addTask(columnId, content, priority);
                }}
              />
            </div>

            {/* Right: User & Mobile Action */}
            <div className="flex items-center gap-6">
              {/* Search & Filter */}
              <div className="hidden xl:flex items-center gap-3 border-r border-dark-border/50 pr-6 mr-2">
                <div className="relative group">
                  <svg className="w-4 h-4 absolute left-3 top-1/2 -translate-y-1/2 text-text-tertiary group-focus-within:text-brand transition-colors" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M21 21l-6-6m2-5a7 7 0 11-14 0 7 7 0 0114 0z" />
                  </svg>
                  <input 
                    type="text"
                    placeholder="Buscar tareas o etiquetas..."
                    value={searchQuery}
                    onChange={(e) => setSearchQuery(e.target.value)}
                    className="bg-dark-surface border border-dark-border rounded-xl pl-9 pr-4 py-2 text-sm text-text-primary focus:border-brand outline-none w-48 transition-all focus:w-64 placeholder:text-text-tertiary"
                  />
                </div>
                
                <div className="relative">
                  <select
                    value={priorityFilter}
                    onChange={(e) => setPriorityFilter(e.target.value)}
                    className="appearance-none bg-dark-surface border border-dark-border rounded-xl pl-4 pr-10 py-2 text-sm text-text-primary focus:border-brand outline-none cursor-pointer hover:border-brand/50 transition-colors"
                  >
                    <option value="all">Todas las prioridades</option>
                    <option value="Alto">Alta Prioridad</option>
                    <option value="Medio">Media Prioridad</option>
                    <option value="Bajo">Baja Prioridad</option>
                  </select>
                  <svg className="w-4 h-4 absolute right-3 top-1/2 -translate-y-1/2 text-text-tertiary pointer-events-none" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M19 9l-7 7-7-7" />
                  </svg>
                </div>

                {/* Tag Filter */}
                <div className="relative">
                  <button
                    onClick={() => setShowTagFilter(!showTagFilter)}
                    className="appearance-none bg-dark-surface border border-dark-border rounded-xl pl-4 pr-10 py-2 text-sm text-text-primary hover:border-brand/50 outline-none cursor-pointer transition-colors flex items-center gap-2"
                  >
                    <svg className="w-4 h-4" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                      <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M7 7h.01M7 3h5c.512 0 1.024.195 1.414.586l7 7a2 2 0 010 2.828l-7 7a2 2 0 01-2.828 0l-7-7A1.994 1.994 0 013 12V7a4 4 0 014-4z" />
                    </svg>
                    <span>{selectedTags.length > 0 ? `${selectedTags.length} etiqueta${selectedTags.length > 1 ? 's' : ''}` : 'Etiquetas'}</span>
                  </button>
                  <svg className="w-4 h-4 absolute right-3 top-1/2 -translate-y-1/2 text-text-tertiary pointer-events-none" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M19 9l-7 7-7-7" />
                  </svg>

                  {/* Tag Filter Dropdown */}
                  {showTagFilter && (
                    <>
                      <div 
                        className="fixed inset-0 z-40" 
                        onClick={() => setShowTagFilter(false)}
                      />
                      <div className="absolute top-full right-0 mt-2 w-64 bg-dark-card border border-dark-border rounded-xl shadow-xl z-50 p-4 animate-in fade-in zoom-in-95 duration-200">
                        <div className="flex justify-between items-center mb-3">
                          <h3 className="text-sm font-bold text-white">Filtrar por etiquetas</h3>
                          {selectedTags.length > 0 && (
                            <button 
                              onClick={() => setSelectedTags([])}
                              className="text-xs text-text-tertiary hover:text-brand transition-colors"
                            >
                              Limpiar
                            </button>
                          )}
                        </div>
                        
                        <div className="space-y-2 max-h-64 overflow-y-auto custom-scrollbar">
                          {tags.length === 0 ? (
                            <p className="text-xs text-text-tertiary text-center py-4">No hay etiquetas creadas</p>
                          ) : (
                            tags.map(tag => (
                              <button
                                key={tag.id}
                                onClick={() => {
                                  setSelectedTags(prev => 
                                    prev.includes(tag.id) 
                                      ? prev.filter(id => id !== tag.id)
                                      : [...prev, tag.id]
                                  );
                                }}
                                className={`w-full text-left px-3 py-2 rounded-lg text-sm flex items-center justify-between group hover:bg-dark-surface transition-colors ${
                                  selectedTags.includes(tag.id) ? 'bg-dark-surface' : ''
                                }`}
                              >
                                <div className="flex items-center gap-2">
                                  <div className="w-3 h-3 rounded-full" style={{ backgroundColor: tag.color }} />
                                  <span className="text-text-primary group-hover:text-white">{tag.name}</span>
                                </div>
                                {selectedTags.includes(tag.id) && (
                                  <svg className="w-4 h-4 text-brand" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M5 13l4 4L19 7" />
                                  </svg>
                                )}
                              </button>
                            ))
                          )}
                        </div>
                      </div>
                    </>
                  )}
                </div>
              </div>
              {/* Admin Toggle */}
              {isAdmin && (
                <button
                  onClick={() => setShowAdminPanel(!showAdminPanel)}
                  className={`
                    hidden md:flex items-center gap-2 px-4 py-2 rounded-xl text-sm font-bold transition-all
                    ${showAdminPanel 
                      ? 'bg-brand text-white shadow-neon' 
                      : 'bg-dark-surface text-text-secondary hover:text-white hover:bg-white/5 border border-dark-border'}
                  `}
                >
                  <svg className="w-5 h-5" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M10.325 4.317c.426-1.756 2.924-1.756 3.35 0a1.724 1.724 0 002.573 1.066c1.543-.94 3.31.826 2.37 2.37a1.724 1.724 0 001.065 2.572c1.756.426 1.756 2.924 0 3.35a1.724 1.724 0 00-1.066 2.573c.94 1.543-.826 3.31-2.37 2.37a1.724 1.724 0 00-2.572 1.065c-.426 1.756-2.924 1.756-3.35 0a1.724 1.724 0 00-2.573-1.066c-1.543.94-3.31-.826-2.37-2.37a1.724 1.724 0 00-1.065-2.572c-1.756-.426-1.756-2.924 0-3.35a1.724 1.724 0 001.066-2.573c-.94-1.543.826-3.31 2.37-2.37.996.608 2.296.07 2.572-1.065z" />
                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M15 12a3 3 0 11-6 0 3 3 0 016 0z" />
                  </svg>
                  Admin
                </button>
              )}
              {/* Mobile Create Button (Visible only on mobile) */}
              <div className="md:hidden">
                <FloatingActionButton 
                  isAdmin={!!isAdmin}
                  onCreateTask={(content, priority, columnId) => {
                    useKanbanStore.getState().addTask(columnId, content, priority);
                  }}
                />
              </div>

              {/* User Avatar & Info */}
              <div className="flex items-center gap-4">
                <div className="w-10 h-10 rounded-full bg-dark-surface border border-dark-border flex items-center justify-center text-white text-sm font-bold shadow-card ring-2 ring-transparent hover:ring-brand/50 transition-all">
                  {getUserInitials(session.user.email)}
                </div>
                <div className="hidden md:block">
                  <p className="text-sm font-semibold text-white leading-none mb-1">
                    {session.user.email.split('@')[0]}
                  </p>
                  <button 
                    onClick={handleLogout}
                    className="text-xs text-text-secondary hover:text-accent transition-colors flex items-center gap-1"
                  >
                    Cerrar sesión
                    <svg className="w-3 h-3" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                      <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M17 16l4-4m0 0l-4-4m4 4H7m6 4v1a3 3 0 01-3 3H6a3 3 0 01-3-3V7a3 3 0 013-3h4a3 3 0 013 3v1" />
                    </svg>
                  </button>
                </div>
              </div>
            </div>
          </div>
        </div>
      </nav>

      {/* Main Content */}
      <main className="flex-1 p-6 md:p-8 overflow-hidden">
        {showAdminPanel ? (
          <AdminPanel />
        ) : (
          <DragDropContext onDragEnd={onDragEnd}>
            <div className="flex gap-6 overflow-x-auto pb-8 custom-scrollbar max-w-[1920px] mx-auto h-full items-start pt-4">
              {columns.map((col) => (
                <Column
                  key={col.id}
                  column={col}
                  tasks={tasks.filter((t) => {
                    const matchesSearch = t.content.toLowerCase().includes(searchQuery.toLowerCase()) || 
                                          t.tags?.some((tag: Tag) => tag.name.toLowerCase().includes(searchQuery.toLowerCase()));
                    const matchesPriority = priorityFilter === "all" || t.priority === priorityFilter;
                    const matchesTags = selectedTags.length === 0 || t.tags?.some(tag => selectedTags.includes(tag.id));
                    return t.columnId === col.id && matchesSearch && matchesPriority && matchesTags;
                  })}
                />
              ))}
            </div>
          </DragDropContext>
        )}
      </main>
    </div>
  );
}

export default App;