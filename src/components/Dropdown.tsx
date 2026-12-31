'use client';

import * as Select from '@radix-ui/react-select';
import { useRef, useState, type ReactNode } from 'react';
import { Icon } from './Icon';
import { useLanguage } from './Language';

interface DropdownProps<T extends string | number> {
  label: string;
  value: T;
  options: readonly { id: T; label: string; detail?: string }[];
  onChange: (value: T) => void;
  icon?: ReactNode;
  className?: string;
  disabled?: boolean;
  align?: 'start' | 'end';
}

export function Dropdown<T extends string | number>({
  label, value, options, onChange, icon, className = '', disabled, align = 'start',
}: DropdownProps<T>) {
  const { t } = useLanguage();
  const trigger = useRef<HTMLButtonElement>(null);
  const [container, setContainer] = useState<Element | null>(null);
  const selected = options.find((option) => option.id === value);

  return (
    <Select.Root
      value={`option:${value}`}
      disabled={disabled}
      onOpenChange={(open) => {
        // Keep the menu inside the browser's top layer in search and fullscreen.
        if (open) setContainer(trigger.current?.closest('dialog[open]') ?? document.fullscreenElement);
      }}
      onValueChange={(key) => {
        const option = options.find(({ id }) => `option:${id}` === key);
        if (option) onChange(option.id);
      }}
    >
      <Select.Trigger ref={trigger} className={`dropdown ${className}`} aria-label={t(label)}>
        {icon}
        <Select.Value>{selected && t(selected.label)}</Select.Value>
        <Icon name="down" size={16} />
      </Select.Trigger>
      <Select.Portal container={container}>
        <Select.Content className="dropdown-menu" position="popper" align={align}
          sideOffset={8} collisionPadding={12} aria-label={t(label)}>
          <Select.ScrollUpButton className="dropdown-scroll"><Icon name="down" size={16} /></Select.ScrollUpButton>
          <Select.Viewport>
            {options.map((option) => (
              <Select.Item key={option.id} value={`option:${option.id}`} textValue={t(option.label)}
                className="dropdown-item">
                <span>
                  <Select.ItemText>{t(option.label)}</Select.ItemText>
                  {option.detail && <small>{t(option.detail)}</small>}
                </span>
                <Select.ItemIndicator><Icon name="check" size={18} /></Select.ItemIndicator>
              </Select.Item>
            ))}
          </Select.Viewport>
          <Select.ScrollDownButton className="dropdown-scroll"><Icon name="down" size={16} /></Select.ScrollDownButton>
        </Select.Content>
      </Select.Portal>
    </Select.Root>
  );
}
