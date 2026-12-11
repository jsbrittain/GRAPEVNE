import Box from '@mui/material/Box';
import Button from '@mui/material/Button';
import Grid from '@mui/material/GridLegacy';
import Paper from '@mui/material/Paper';
import Tab from '@mui/material/Tab';
import Tabs from '@mui/material/Tabs';
import Typography from '@mui/material/Typography';
import { styled } from '@mui/material/styles';
import React, { useEffect, useState } from 'react';

import { settingsWriteStoreConfig } from 'redux/actions';
import { useAppDispatch } from 'redux/store/hooks';

import DarkModeOption from './DarkModeOption';
import EnvironmentOptions from './EnvironmentOptions';
import InterfaceOptions from './InterfaceOptions';
import RepoOptions from './RepoOptions';
import RuntimeOptions from './RuntimeOptions';
import SnakemakeOptions from './SnakemakeOptions';
import WorkflowAlerts from './WorkflowAlerts';

const OptionsPanel = styled(Paper)(({ theme }) => ({
  ...theme.typography.body2,
  padding: theme.spacing(2),
  marginBottom: theme.spacing(2),
  color: theme.palette.text.secondary,
}));

type SettingsSection = 'general' | 'sources' | 'execution' | 'advanced';

const Settings = () => {
  const dispatch = useAppDispatch();
  const [section, setSection] = useState<SettingsSection>('general');
  const [saved, setSaved] = useState(false);

  useEffect(() => {
    return () => {
      dispatch(settingsWriteStoreConfig());
    };
  }, []);

  const save = () => {
    dispatch(settingsWriteStoreConfig());
    setSaved(true);
    window.setTimeout(() => setSaved(false), 1500);
  };

  return (
    <Box sx={{ display: 'flex', flexDirection: 'column', height: '100%', width: '100%' }}>
      <Box
        sx={{
          display: 'flex',
          justifyContent: 'space-between',
          alignItems: 'center',
          px: 2,
          pt: 2,
        }}
      >
        <Box>
          <Typography variant="h5" component="span">
            Settings
          </Typography>
          <Box component="span" sx={{ color: 'text.secondary', ml: 1 }}>
            Application, repository and execution settings
          </Box>
        </Box>
        <Button id="btnSettingsSave" variant="contained" onClick={save}>
          {saved ? 'Saved' : 'Save settings'}
        </Button>
      </Box>
      <Box sx={{ display: 'flex', flex: 1, minHeight: 0 }}>
        <Tabs
          orientation="vertical"
          value={section}
          onChange={(_event, value) => setSection(value)}
          sx={{ borderRight: 1, borderColor: 'divider', minWidth: 160, pt: 2 }}
        >
          <Tab id="settings-tab-general" label="General" value="general" />
          <Tab id="settings-tab-sources" label="Sources" value="sources" />
          <Tab id="settings-tab-execution" label="Execution" value="execution" />
          <Tab id="settings-tab-advanced" label="Advanced" value="advanced" />
        </Tabs>
        <Box sx={{ flex: 1, overflowY: 'auto', p: 2 }}>
          <Grid container spacing={0} justifyContent="center">
            <Grid item xs={11} md={9}>
              {section === 'general' && (
                <>
                  <OptionsPanel>
                    <Box sx={{ display: 'flex', justifyContent: 'flex-end' }}>
                      <DarkModeOption />
                    </Box>
                    <InterfaceOptions labelWidth="25%" />
                  </OptionsPanel>
                </>
              )}
              {section === 'sources' && (
                <OptionsPanel>
                  <RepoOptions />
                </OptionsPanel>
              )}
              {section === 'execution' && (
                <>
                  <OptionsPanel>
                    <RuntimeOptions />
                  </OptionsPanel>
                  <OptionsPanel>
                    <SnakemakeOptions labelWidth="25%" />
                  </OptionsPanel>
                  <OptionsPanel>
                    <EnvironmentOptions labelWidth="25%" />
                  </OptionsPanel>
                </>
              )}
              {section === 'advanced' && (
                <OptionsPanel>
                  <WorkflowAlerts labelWidth="25%" />
                </OptionsPanel>
              )}
            </Grid>
          </Grid>
        </Box>
      </Box>
    </Box>
  );
};

export default Settings;
