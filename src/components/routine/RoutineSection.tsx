import { useApp } from '../../context/AppContext';
import { HabitsSection } from './HabitsSection';
import { ShoppingWishlistSection } from './ShoppingWishlistSection';
import { TasksSection } from './TasksSection';

export function RoutineSection() {
  const { tx } = useApp();
  return (
    <div className="space-y-5 sm:space-y-6 stagger-children">
      <div>
        <h2 className="font-display text-[24px] sm:text-[26px] font-bold tracking-[-0.03em] text-[#1D1D1F] leading-tight">
          {tx('Routine, Shopping & Habits', 'Rotina, Compras & Hábitos')}
        </h2>
        <p className="text-[13.5px] text-[#6E6E73] mt-0.5">
          {tx(
            'Manage today’s tasks, groceries/wishlist and track your daily streaks.',
            'Gere os teus afazeres de hoje, lista de compras/wishlist e acompanha as tuas sequências.'
          )}
        </p>
      </div>

      <TasksSection />
      <ShoppingWishlistSection />
      <HabitsSection />
    </div>
  );
}
