import { describe, expect, it } from 'vitest';
import kt from '../../../android/src-tauri/gen/android/app/src/main/java/com/atrees/phone/NeuralShaders.kt?raw';
import { ADD_FS, BLUR_FS, COMPOSITE_FS, COPY_FS, GRAIN_VS, POINT_VS, QUAD_VS } from './neuralOrb';

/** The orb over other apps draws with a Kotlin copy of these shaders. Drift is invisible until it looks wrong. */
describe('the floating orb draws with the same shaders as the app', () => {
  const shaders = { GRAIN_VS, ADD_FS, POINT_VS, QUAD_VS, COPY_FS, BLUR_FS, COMPOSITE_FS };

  it.each(Object.entries(shaders))('%s is in the Kotlin copy, unchanged', (name, source) => {
    expect(kt).toContain(`${name} = """${source}"""`);
  });
});
