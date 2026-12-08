import React, { useState } from 'react';
import { extractErrorMessage } from '../../api/client';
import { employeesApi } from '../../api/employees.api';
import { FormError } from '../../components/form/FormError';
import { FormField } from '../../components/form/FormField';
import { Button } from '../../components/ui/Button';
import { Input } from '../../components/ui/Input';
import { Select } from '../../components/ui/Select';
import { StatusBadge } from '../../components/ui/StatusBadge';
import { EmployeeSkillRecord, MasterItem } from '../../types';

interface SkillsTabProps {
  employeeId: number;
  skills: EmployeeSkillRecord[];
  skillsMaster: MasterItem[];
  onUpdated: () => Promise<void>;
}

export function SkillsTab({ employeeId, skills, skillsMaster, onUpdated }: SkillsTabProps) {
  const [skillId, setSkillId] = useState('');
  const [yoe, setYoe] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);

  async function handleSaveSkill(e: React.FormEvent) {
    e.preventDefault();
    setError(null);
    const numYoe = Number(yoe);
    if (!skillId) {
      setError('Select a skill.');
      return;
    }
    if (Number.isNaN(numYoe) || numYoe < 0 || numYoe > 60) {
      setError('Years of experience must be between 0 and 60.');
      return;
    }

    setSaving(true);
    try {
      await employeesApi.upsertSkill(employeeId, {
        skill_id: Number(skillId),
        year_of_experience: numYoe,
      });
      setSkillId('');
      setYoe('');
      await onUpdated();
    } catch (err) {
      setError(extractErrorMessage(err));
    } finally {
      setSaving(false);
    }
  }

  async function handleToggle(sId: number, nextActive: boolean) {
    setError(null);
    try {
      await employeesApi.toggleSkill(employeeId, sId, nextActive);
      await onUpdated();
    } catch (err) {
      setError(extractErrorMessage(err));
    }
  }

  return (
    <section className="bg-surface-container-lowest border border-outline-variant rounded p-gutter-lg flex flex-col gap-gutter-md">
      <h3 className="font-headline text-headline-md text-on-surface">Skills</h3>

      <FormError message={error} />

      <form onSubmit={handleSaveSkill} className="flex flex-wrap items-end gap-gutter-md">
        <div className="w-full sm:w-64">
          <FormField label="Skill" htmlFor="emp-skill-select">
            <Select id="emp-skill-select" value={skillId} onChange={(e) => setSkillId(e.target.value)}>
              <option value="">Select skill...</option>
              {skillsMaster.map((s) => (
                <option key={s.id} value={s.id}>
                  {s.name}
                </option>
              ))}
            </Select>
          </FormField>
        </div>
        <div className="w-full sm:w-44">
          <FormField label="Years of experience" htmlFor="emp-skill-yoe">
            <Input
              id="emp-skill-yoe"
              type="number"
              step="0.5"
              min="0"
              max="60"
              placeholder="e.g. 3.5"
              value={yoe}
              onChange={(e) => setYoe(e.target.value)}
            />
          </FormField>
        </div>
        <Button type="submit" loading={saving}>
          Add or update skill
        </Button>
      </form>

      <div className="overflow-x-auto border border-outline-variant rounded">
        <table className="w-full text-left border-collapse">
          <thead className="bg-surface-container-low border-b border-outline-variant">
            <tr>
              <th className="px-gutter-md py-gutter-sm font-label text-label-md text-on-surface-variant">Skill</th>
              <th className="px-gutter-md py-gutter-sm font-label text-label-md text-on-surface-variant">Experience</th>
              <th className="px-gutter-md py-gutter-sm font-label text-label-md text-on-surface-variant">Visibility</th>
              <th className="px-gutter-md py-gutter-sm font-label text-label-md text-on-surface-variant text-right">Action</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-outline-variant">
            {skills.length === 0 ? (
              <tr>
                <td colSpan={4} className="px-gutter-md py-gutter-lg text-center text-body-sm text-on-surface-variant">
                  No skills recorded yet.
                </td>
              </tr>
            ) : (
              skills.map((s) => (
                <tr key={s.skill_id}>
                  <td className="px-gutter-md py-2.5 text-body-sm text-on-surface">{s.skill.skill_name}</td>
                  <td className="px-gutter-md py-2.5 text-body-sm text-on-surface-variant tabular-nums">
                    {s.year_of_experience} yrs
                  </td>
                  <td className="px-gutter-md py-2.5">
                    <StatusBadge status={s.is_active} />
                  </td>
                  <td className="px-gutter-md py-2.5 text-right">
                    <button
                      type="button"
                      onClick={() => void handleToggle(s.skill_id, !s.is_active)}
                      className="font-label text-label-md text-primary hover:underline"
                    >
                      {s.is_active ? 'Archive' : 'Restore'}
                    </button>
                  </td>
                </tr>
              ))
            )}
          </tbody>
        </table>
      </div>
    </section>
  );
}
