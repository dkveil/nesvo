import { useMemo, useState } from 'react';
import type { EditorTarget } from '@/widgets/workflow-definitions';
import type { WorkspaceStore } from '@/pages/workspace/model/types';
import { assistantAddedNames } from './assistant-names';

type UseWorkflowAssistantInput = {
  workflowsEditor: EditorTarget | null;
  store: WorkspaceStore;
  workflowsSource: { hostId: string; directory: string };
};

export function useWorkflowAssistant({
  workflowsEditor,
  store,
  workflowsSource,
}: UseWorkflowAssistantInput) {
  const [assistantDrawerHost, setAssistantDrawerHost] =
    useState<HTMLDivElement | null>(null);
  const editorAssistantAdded = useMemo(
    () =>
      workflowsEditor
        ? assistantAddedNames(
            store.assistantChanges[workflowsEditor.hostId] ?? [],
            'step',
            workflowsEditor.directory,
          )
        : [],
    [store.assistantChanges, workflowsEditor],
  );
  const listAssistantAdded = useMemo(
    () =>
      assistantAddedNames(
        store.assistantChanges[workflowsSource.hostId] ?? [],
        'workflow',
        workflowsSource.directory,
      ),
    [store.assistantChanges, workflowsSource],
  );
  return {
    assistantDrawerHost,
    setAssistantDrawerHost,
    editorAssistantAdded,
    listAssistantAdded,
  };
}
