import fs from 'fs';
import JSZip from 'jszip';
import os from 'os';
import path from 'path';

export interface SceneDocument {
  schema_version: 2;
  nodes: unknown[];
  edges: unknown[];
  [key: string]: unknown;
}

export const IsV2Scene = (content: unknown): content is SceneDocument => {
  if (typeof content !== 'object' || content === null) return false;
  const scene = content as Record<string, unknown>;
  return scene.schema_version === 2 && Array.isArray(scene.nodes) && Array.isArray(scene.edges);
};

const AddFolderToZip = (zip: JSZip, folder: string, current = '') => {
  for (const entry of fs.readdirSync(path.join(folder, current), { withFileTypes: true })) {
    const relative = path.join(current, entry.name);
    if (entry.isDirectory()) {
      AddFolderToZip(zip, folder, relative);
    } else {
      zip.file(relative.split(path.sep).join('/'), fs.readFileSync(path.join(folder, relative)));
    }
  }
};

export const BuildV2SceneTo = async (
  scene: SceneDocument,
  repoRoot: string,
  output: string,
): Promise<string> => {
  const core = await import('grapevne-core');
  core.buildScene(scene as never, core.loadRepository(repoRoot), output);
  return output;
};

export const BuildV2SceneZip = async (
  scene: SceneDocument,
  repoRoot: string,
): Promise<{ folder: string; zip: Buffer }> => {
  const core = await import('grapevne-core');
  const folder = fs.mkdtempSync(path.join(os.tmpdir(), 'gvne-build-'));
  core.buildScene(scene as never, core.loadRepository(repoRoot), folder);
  const zip = new JSZip();
  AddFolderToZip(zip, folder);
  return { folder, zip: await zip.generateAsync({ type: 'nodebuffer' }) };
};
