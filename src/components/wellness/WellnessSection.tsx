import { useApp } from '../../context/AppContext';
import { DocumentsVaultSection } from './DocumentsVaultSection';
import { HealthSection } from './HealthSection';
import { NotesSection } from './NotesSection';

export function WellnessSection() {
  const { tx } = useApp();
  return (
    <div className="space-y-5 sm:space-y-6 stagger-children">
      <div>
        <h2 className="font-display text-[24px] sm:text-[26px] font-bold tracking-[-0.03em] text-[#1D1D1F] leading-tight">
          {tx('Health, Documents & Notes', 'Saúde, Documentos & Notas')}
        </h2>
        <p className="text-[13.5px] text-[#6E6E73] mt-0.5">
          {tx(
            'Daily medication, document/warranty expiry vault and searchable notes & links.',
            'Medicação diária, cofre de documentos/garantias com alertas e cofre de notas e links úteis.'
          )}
        </p>
      </div>

      <HealthSection />
      <DocumentsVaultSection />
      <NotesSection />
    </div>
  );
}
