import { createStore } from '@/shared/lib';

export type AiWorkspaceTab = 'chat' | 'negative';

export type AiWorkspaceStoreState = {
  readonly activeTab: AiWorkspaceTab;
};

export const aiWorkspaceStore = createStore<AiWorkspaceStoreState>({
  activeTab: 'chat',
});

export function setAiWorkspaceTab(activeTab: AiWorkspaceTab): void {
  aiWorkspaceStore.setState({ activeTab });
}
