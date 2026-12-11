import React, { useEffect, useState } from 'react';

import Box from '@mui/material/Box';
import Button from '@mui/material/Button';
import Chip from '@mui/material/Chip';
import Grid from '@mui/material/GridLegacy';
import Typography from '@mui/material/Typography';

interface RuntimeStatus {
  ready: boolean;
  root: string;
  env: string;
  snakemake: string;
  version?: string;
}

const runtimeAPI = window.runtimeAPI;

const RuntimeOptions = () => {
  const [status, setStatus] = useState<RuntimeStatus | null>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const [progress, setProgress] = useState('');

  const refresh = async () => {
    if (!runtimeAPI) return;
    const response = await runtimeAPI.Status();
    setStatus(response['body'] as RuntimeStatus);
  };

  useEffect(() => {
    refresh();
    if (!runtimeAPI) return;
    runtimeAPI.OnProgress((line) => setProgress(line));
    return () => runtimeAPI.OffProgress();
  }, []);

  const prepare = async () => {
    if (!runtimeAPI) return;
    setBusy(true);
    setError('');
    setProgress('Starting runtime preparation...');
    try {
      const response = await runtimeAPI.Ensure();
      if (response['returncode'] !== 0) {
        setError(
          String((response['body'] as Record<string, unknown>)['error'] ?? 'Runtime setup failed.'),
        );
      }
    } catch (err) {
      setError(String(err));
    } finally {
      setBusy(false);
      await refresh();
    }
  };

  const cancel = async () => {
    if (!runtimeAPI) return;
    await runtimeAPI.Cancel();
  };

  return (
    <Box sx={{ display: 'flex', flexDirection: 'column', rowGap: 1, width: '100%' }}>
      <Box sx={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
        <Box>
          <Typography variant="subtitle1">Workflow runtime</Typography>
          <Typography variant="body2">
            Bundled micromamba + Snakemake v9. Prepared on first Build &amp; Run, or here.
          </Typography>
        </Box>
        <Chip
          label={
            status?.ready ? `Ready${status.version ? ` (${status.version})` : ''}` : 'Not prepared'
          }
          color={status?.ready ? 'success' : 'default'}
          size="small"
        />
      </Box>
      <Grid container spacing={1}>
        <Grid item xs={12}>
          <Button id="btnRuntimePrepare" variant="outlined" onClick={prepare} disabled={busy}>
            {busy ? 'Preparing...' : status?.ready ? 'Verify runtime' : 'Prepare runtime'}
          </Button>
          {busy && (
            <Button id="btnRuntimeCancel" variant="text" color="inherit" onClick={cancel}>
              Cancel
            </Button>
          )}
        </Grid>
        {status && (
          <>
            <Grid item xs={12}>
              <Typography variant="caption">Runtime root: {status.root}</Typography>
            </Grid>
            <Grid item xs={12}>
              <Typography variant="caption">Snakemake: {status.snakemake}</Typography>
            </Grid>
          </>
        )}
        {progress && (
          <Grid item xs={12}>
            <Typography variant="caption" color="text.secondary">
              {progress}
            </Typography>
          </Grid>
        )}
        {error && (
          <Grid item xs={12}>
            <Typography variant="body2" color="error">
              {error}
            </Typography>
          </Grid>
        )}
      </Grid>
    </Box>
  );
};

export default RuntimeOptions;
