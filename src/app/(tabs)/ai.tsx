import { AiAdvisorScreen } from '@/features/ai-advisor';
import { NegativePreviewScreen } from '@/features/negative-preview';
import { isFeatureEnabled } from '@/shared/config';
import { type AiWorkspaceTab, aiWorkspaceStore, setAiWorkspaceTab } from '@/shared/domain';
import { useStore } from '@/shared/lib';
import { SegmentedControl } from '@/shared/ui';

const AI_WORKSPACE_OPTIONS = [
  { value: 'chat', label: 'Trợ lý Chat' },
  { value: 'negative', label: 'Quét Âm bản' },
] as const;

export default function AiWorkspaceTabScreen() {
  const activeTab = useStore(aiWorkspaceStore, (state) => state.activeTab);
  if (!isFeatureEnabled('negativePreviewEntry')) {
    return <AiAdvisorScreen mode="tab" />;
  }

  const tabSwitcher = (
    <SegmentedControl<AiWorkspaceTab>
      testIDPrefix="ai.workspace"
      options={AI_WORKSPACE_OPTIONS}
      value={activeTab}
      onChange={setAiWorkspaceTab}
    />
  );

  return activeTab === 'negative' ? (
    <NegativePreviewScreen mode="tab" tabSwitcher={tabSwitcher} />
  ) : (
    <AiAdvisorScreen mode="tab" tabSwitcher={tabSwitcher} />
  );
}
