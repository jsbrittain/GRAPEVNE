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

export const RuntimeEnv = (env: Record<string, string>): NodeJS.ProcessEnv => {
  const pathVar = process.platform === 'win32' ? 'Path' : 'PATH';
  const base = process.resourcesPath
    ? path.join(
        process.resourcesPath,
        'app',
        'dist',
        'conda',
        process.platform === 'win32' ? 'condabin' : 'bin',
      )
    : undefined;
  const userPath = env[pathVar] ?? env.PATH ?? env.Path;
  const entries = [userPath, base, process.env[pathVar]].filter(
    (entry): entry is string => typeof entry === 'string' && entry.length > 0,
  );
  return {
    ...process.env,
    ...env,
    [pathVar]: entries.join(path.delimiter),
  };
};

export const RunV2Snakemake = async (
  args: string[],
  cwd: string,
  env: Record<string, string>,
  onStdout: (line: string) => void,
  onStderr: (line: string) => void,
) => {
  const core = await import('grapevne-core');
  return core.runSnakemake(args, { cwd, env: RuntimeEnv(env), onStdout, onStderr });
};

const RepositoryForScene = async (scene: SceneDocument, repoRoot: string) => {
  const core = await import('grapevne-core');
  const remote = (scene.nodes as Array<Record<string, unknown>>)
    .map((node) => node.source as Record<string, unknown> | undefined)
    .find((source) => source?.type === 'github');
  if (remote) {
    return core.fetchRemoteRepository(
      String(remote.repo),
      remote.ref as { kind: 'branch' | 'tag' | 'commit'; value: string },
    );
  }
  return core.loadRepository(repoRoot);
};

export const BuildV2SceneTo = async (
  scene: SceneDocument,
  repoRoot: string,
  output: string,
  withLockfile = true,
): Promise<string> => {
  const core = await import('grapevne-core');
  const repository = await RepositoryForScene(scene, repoRoot);
  core.buildScene(scene as never, repository, output);
  if (withLockfile) {
    core.writeLockfile(scene as never, repository, path.join(output, 'grapevne.lock.json'));
  }
  return output;
};

export const BuildV2SceneZip = async (
  scene: SceneDocument,
  repoRoot: string,
): Promise<{ folder: string; zip: Buffer }> => {
  const core = await import('grapevne-core');
  const folder = fs.mkdtempSync(path.join(os.tmpdir(), 'gvne-build-'));
  const repository = await RepositoryForScene(scene, repoRoot);
  core.buildScene(scene as never, repository, folder);
  core.writeLockfile(scene as never, repository, path.join(folder, 'grapevne.lock.json'));
  const zip = new JSZip();
  AddFolderToZip(zip, folder);
  return { folder, zip: await zip.generateAsync({ type: 'nodebuffer' }) };
};
