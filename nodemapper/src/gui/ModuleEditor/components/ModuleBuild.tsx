import Box from '@mui/material/Box';
import Button from '@mui/material/Button';
import Checkbox from '@mui/material/Checkbox';
import Divider from '@mui/material/Divider';
import FormControlLabel from '@mui/material/FormControlLabel';
import Grid from '@mui/material/GridLegacy';
import Typography from '@mui/material/Typography';
import DialogWait from 'components/DialogWait';
import React from 'react';

import {
  newmoduleBuild,
  newmoduleClear,
  newmoduleLoad,
  newmoduleOpenModuleFolder,
  newmoduleUpdateBuild,
} from 'redux/actions';
import { useAppDispatch, useAppSelector } from 'redux/store/hooks';

const displayAPI = window.displayAPI;

const ModuleBuild = () => {
  const moduleState = useAppSelector((state) => state.newmodule);
  const building = useAppSelector((state) => state.newmodule.result.building);
  const overwrite = useAppSelector(
    (state) => state.newmodule.build.overwrite_existing_module_folder,
  );
  const dispatch = useAppDispatch();

  const handleBuildClick = () => {
    dispatch(newmoduleBuild());
  };

  const handleClearClick = () => {
    dispatch(newmoduleClear());
  };

  const handleOpenModuleFolder = () => {
    dispatch(newmoduleOpenModuleFolder());
  };

  const handleLoadModule = async () => {
    const folders = await displayAPI.SelectFolder('');
    if (folders.length === 0) return;
    dispatch(newmoduleLoad(folders[0]));
  };

  return (
    <Box sx={{ width: '100%' }}>
      <Typography variant="h6" gutterBottom>
        Build
      </Typography>
      <Typography variant="body2" gutterBottom>
        Create the module by building it from the provided configuration.
      </Typography>
      <Divider />
      <Box sx={{ mt: 2 }}>
        <Grid container spacing={1} alignItems="center" justifyContent="center">
          <Grid item>
            <Button id="btnNewModuleLoad" variant="outlined" onClick={handleLoadModule}>
              Open existing module
            </Button>
          </Grid>
          <Grid item>
            <Button id="btnNewModuleBuild" variant="contained" onClick={handleBuildClick}>
              Build
            </Button>
          </Grid>
          {/*<Grid item>
            <Button
              id="btnNewModuleValidate"
              variant="contained"
              onClick={handleValidateClick}
              disabled={!moduleState.result.folder}
            >
              Validate
            </Button>
          </Grid>*/}
          <Grid item>
            <Button
              id="btnNewModuleOpenModuleFolder"
              variant="contained"
              onClick={handleOpenModuleFolder}
              disabled={!moduleState.result.folder}
            >
              Open module folder
            </Button>
          </Grid>
          <Grid item>
            <Button id="btnNewModuleClear" variant="contained" onClick={handleClearClick}>
              Clear
            </Button>
          </Grid>
        </Grid>
        <FormControlLabel
          control={
            <Checkbox
              id="newmodule-overwrite"
              checked={overwrite}
              onChange={(event) =>
                dispatch(
                  newmoduleUpdateBuild({
                    overwrite_existing_module_folder: event.target.checked,
                  }),
                )
              }
            />
          }
          label="Overwrite existing module folder"
        />
        <DialogWait open={building} text={'Building module...'} />
      </Box>
    </Box>
  );
};

export default ModuleBuild;
