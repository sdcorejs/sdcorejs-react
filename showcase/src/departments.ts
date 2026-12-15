import type { SdTreeItemStatic } from '@sdcorejs/react/components/tree';
type Team = { code: number; name: string };
export const departments: SdTreeItemStatic<Team>[] = [
  {
    id: 'sales',
    label: 'Kinh doanh',
    expanded: true,
    data: { code: 0, name: 'Kinh doanh' },
    children: [
      { id: 'east', label: 'Miền Trung', data: { code: 1, name: 'Miền Trung' } },
      { id: 'south', label: 'Miền Nam', data: { code: 2, name: 'Miền Nam' } },
    ],
  },
  { id: 'ops', label: 'Vận hành', data: { code: 3, name: 'Vận hành' } },
];
