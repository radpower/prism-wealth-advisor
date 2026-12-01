import React, { createContext, useContext, useEffect, useMemo, useState } from 'react';
import { hubFirebaseRepository } from '../services/hubFirebaseRepo';
import type {
  CalendarEvent,
  DocumentItem,
  HabitItem,
  HealthEntry,
  NoteItem,
  ShoppingItem,
  TaskItem,
} from '../types';
import { useApp } from './AppContext';

interface PersonalHubContextValue {
  calendarEvents: CalendarEvent[];
  tasks: TaskItem[];
  healthEntries: HealthEntry[];
  habits: HabitItem[];
  notes: NoteItem[];
  documents: DocumentItem[];
  shoppingItems: ShoppingItem[];
}

const PersonalHubContext = createContext<PersonalHubContextValue | null>(null);

export function PersonalHubProvider({ children }: { children: React.ReactNode }) {
  const { household, user } = useApp();

  const [calendarEvents, setCalendarEvents] = useState<CalendarEvent[]>([]);
  const [tasks, setTasks] = useState<TaskItem[]>([]);
  const [healthEntries, setHealthEntries] = useState<HealthEntry[]>([]);
  const [habits, setHabits] = useState<HabitItem[]>([]);
  const [notes, setNotes] = useState<NoteItem[]>([]);
  const [documents, setDocuments] = useState<DocumentItem[]>([]);
  const [shoppingItems, setShoppingItems] = useState<ShoppingItem[]>([]);

  useEffect(() => {
    if (!household?.id || !user?.uid) {
      setCalendarEvents([]);
      setTasks([]);
      setHealthEntries([]);
      setHabits([]);
      setNotes([]);
      setDocuments([]);
      setShoppingItems([]);
      return;
    }

    const unsubEvents = hubFirebaseRepository.subscribeCalendarEvents(
      household.id,
      setCalendarEvents,
      (err) => console.error('Erro agenda:', err)
    );
    const unsubTasks = hubFirebaseRepository.subscribeTasks(
      household.id,
      setTasks,
      (err) => console.error('Erro tarefas:', err)
    );
    const unsubHealth = hubFirebaseRepository.subscribeHealthEntries(
      household.id,
      setHealthEntries,
      (err) => console.error('Erro saúde:', err)
    );
    const unsubHabits = hubFirebaseRepository.subscribeHabits(
      household.id,
      setHabits,
      (err) => console.error('Erro hábitos:', err)
    );
    const unsubNotes = hubFirebaseRepository.subscribeNotes(
      household.id,
      setNotes,
      (err) => console.error('Erro notas:', err)
    );
    const unsubDocs = hubFirebaseRepository.subscribeDocuments(
      household.id,
      setDocuments,
      (err) => console.error('Erro documentos:', err)
    );
    const unsubShop = hubFirebaseRepository.subscribeShoppingItems(
      household.id,
      setShoppingItems,
      (err) => console.error('Erro lista de compras:', err)
    );

    return () => {
      unsubEvents();
      unsubTasks();
      unsubHealth();
      unsubHabits();
      unsubNotes();
      unsubDocs();
      unsubShop();
    };
  }, [household?.id, user?.uid]);

  const value = useMemo<PersonalHubContextValue>(
    () => ({
      calendarEvents,
      tasks,
      healthEntries,
      habits,
      notes,
      documents,
      shoppingItems,
    }),
    [calendarEvents, tasks, healthEntries, habits, notes, documents, shoppingItems]
  );

  return (
    <PersonalHubContext.Provider value={value}>{children}</PersonalHubContext.Provider>
  );
}

export function useHub(): PersonalHubContextValue {
  const ctx = useContext(PersonalHubContext);
  if (!ctx) throw new Error('useHub deve ser usado dentro de PersonalHubProvider');
  return ctx;
}
