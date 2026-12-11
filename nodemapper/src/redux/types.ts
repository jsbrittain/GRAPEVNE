import { Edge, Node } from 'NodeMap/scene/Flow';

export interface ISceneTab {
  id: string;
  title: string;
  parentId?: string;
  parentNodeId?: string;
  readonly: boolean;
  nodes: Node[];
  edges: Edge[];
  source?: Record<string, unknown>;
}

enum ConfigPaneDisplay {
  None = '',
  Settings = 'settings',
  Node = 'node',
}

export { ConfigPaneDisplay };
