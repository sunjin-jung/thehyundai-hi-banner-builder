import { useCallback, useEffect, useRef, useState } from 'react';

/**
 * 값을 잠깐 보여줬다가 일정 시간 뒤 숨기는 훅.
 * 예) 이미지 크기를 바꾸는 동안 "150%"를 보여주고, 마지막 변경 1.2초 뒤 사라지게.
 */
export function useTransientValue<T>(durationMs: number) {
  const [value, setValue] = useState<T | null>(null);
  const [visible, setVisible] = useState(false);
  const timerRef = useRef<number>();

  const show = useCallback(
    (next: T) => {
      setValue(next);
      setVisible(true);
      window.clearTimeout(timerRef.current);
      timerRef.current = window.setTimeout(() => setVisible(false), durationMs);
    },
    [durationMs],
  );

  useEffect(() => () => window.clearTimeout(timerRef.current), []);

  return { value, visible, show };
}
