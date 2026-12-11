import AddIcon from '@mui/icons-material/Add';
import DeleteIcon from '@mui/icons-material/Delete';
import Box from '@mui/material/Box';
import Button from '@mui/material/Button';
import Dialog from '@mui/material/Dialog';
import DialogActions from '@mui/material/DialogActions';
import DialogContent from '@mui/material/DialogContent';
import DialogTitle from '@mui/material/DialogTitle';
import IconButton from '@mui/material/IconButton';
import MenuItem from '@mui/material/MenuItem';
import Select from '@mui/material/Select';
import Stack from '@mui/material/Stack';
import TextField from '@mui/material/TextField';
import Typography from '@mui/material/Typography';
import React, { useEffect, useState } from 'react';

import { builderSetWorkflowParameters } from 'redux/actions';
import { useAppDispatch, useAppSelector } from 'redux/store/hooks';
import { IWorkflowParameter } from 'redux/types';

interface Props {
  open: boolean;
  onClose: () => void;
}

const parameterTypes: IWorkflowParameter['type'][] = [
  'string',
  'number',
  'boolean',
  'file',
  'folder',
  'select',
];

const defaultFor = (type: IWorkflowParameter['type']): unknown => {
  if (type === 'number') return 0;
  if (type === 'boolean') return false;
  return '';
};

const asEditable = (parameter: IWorkflowParameter): IWorkflowParameter => ({
  ...parameter,
  default: parameter.default ?? defaultFor(parameter.type),
});

const WorkflowParametersDialog = ({ open, onClose }: Props) => {
  const dispatch = useAppDispatch();
  const stored = useAppSelector((state) => state.builder.workflow_parameters);
  const [parameters, setParameters] = useState<Record<string, IWorkflowParameter>>({});

  useEffect(() => {
    if (open) {
      setParameters(
        Object.fromEntries(
          Object.entries(stored).map(([name, parameter]) => [name, asEditable(parameter)]),
        ),
      );
    }
  }, [open, stored]);

  const names = Object.keys(parameters);
  const updateRow = (oldName: string, nextName: string, patch: Partial<IWorkflowParameter>) => {
    const next: Record<string, IWorkflowParameter> = {};
    for (const name of names) {
      const key = name === oldName ? nextName : name;
      const parameter = name === oldName ? { ...parameters[name], ...patch } : parameters[name];
      next[key] = parameter;
    }
    setParameters(next);
  };

  const updateType = (name: string, type: IWorkflowParameter['type']) => {
    updateRow(name, name, {
      type,
      default: defaultFor(type),
      options: type === 'select' ? (parameters[name].options ?? []) : undefined,
    });
  };

  const updateDefault = (name: string, value: string) => {
    const type = parameters[name].type;
    let next: unknown = value;
    if (type === 'number') next = value === '' ? 0 : Number(value);
    if (type === 'boolean') next = value === 'true';
    updateRow(name, name, { default: next });
  };

  const addParameter = () => {
    let index = names.length + 1;
    let name = `parameter${index}`;
    while (parameters[name]) {
      index += 1;
      name = `parameter${index}`;
    }
    setParameters({
      ...parameters,
      [name]: { type: 'string', default: '', description: '' },
    });
  };

  const removeParameter = (name: string) => {
    const next = { ...parameters };
    delete next[name];
    setParameters(next);
  };

  const save = () => {
    dispatch(builderSetWorkflowParameters(parameters));
    onClose();
  };

  return (
    <Dialog open={open} onClose={onClose} fullWidth maxWidth="md">
      <DialogTitle>Workflow parameters</DialogTitle>
      <DialogContent>
        <Typography variant="body2" color="text.secondary" sx={{ mb: 2 }}>
          Workflow parameters are reusable values that module parameters can bind to. Bindings are
          resolved when the workflow is built.
        </Typography>
        <Stack spacing={1}>
          {names.map((name, index) => {
            const parameter = parameters[name];
            return (
              <Box
                key={`parameter-row-${index}`}
                sx={{
                  display: 'grid',
                  gridTemplateColumns: '1.2fr 0.9fr 1.2fr 1.5fr 40px',
                  gap: 1,
                  alignItems: 'center',
                }}
              >
                <TextField
                  id={`workflow-param-name-${index}`}
                  size="small"
                  label="Name"
                  value={name}
                  onChange={(event) => updateRow(name, event.target.value, {})}
                />
                <Select
                  size="small"
                  value={parameter.type}
                  onChange={(event) =>
                    updateType(name, event.target.value as IWorkflowParameter['type'])
                  }
                >
                  {parameterTypes.map((type) => (
                    <MenuItem key={type} value={type}>
                      {type}
                    </MenuItem>
                  ))}
                </Select>
                <TextField
                  id={`workflow-param-default-${index}`}
                  size="small"
                  label="Default"
                  value={String(parameter.default ?? '')}
                  onChange={(event) => updateDefault(name, event.target.value)}
                />
                <TextField
                  id={`workflow-param-description-${index}`}
                  size="small"
                  label="Description"
                  value={parameter.description ?? ''}
                  onChange={(event) => updateRow(name, name, { description: event.target.value })}
                />
                <IconButton aria-label={`Remove ${name}`} onClick={() => removeParameter(name)}>
                  <DeleteIcon />
                </IconButton>
              </Box>
            );
          })}
        </Stack>
        <Button id="btnWorkflowParameterAdd" startIcon={<AddIcon />} onClick={addParameter}>
          Add parameter
        </Button>
      </DialogContent>
      <DialogActions>
        <Button onClick={onClose}>Cancel</Button>
        <Button id="btnWorkflowParameterSave" variant="contained" onClick={save}>
          Save
        </Button>
      </DialogActions>
    </Dialog>
  );
};

export default WorkflowParametersDialog;
