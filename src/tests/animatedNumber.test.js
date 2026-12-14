import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { mount } from '@vue/test-utils'
import { nextTick } from 'vue'
import AnimatedNumber from '@/components/ui/AnimatedNumber.vue'

describe('AnimatedNumber', () => {
  let frames
  let now

  function stubReducedMotion(reduce) {
    vi.stubGlobal(
      'matchMedia',
      vi.fn().mockReturnValue({ matches: reduce, addEventListener: vi.fn() }),
    )
  }

  function step(time) {
    now = time
    const pending = [...frames.values()]
    frames.clear()
    pending.forEach((frame) => frame(time))
  }

  beforeEach(() => {
    frames = new Map()
    now = 0
    let id = 0
    vi.stubGlobal('requestAnimationFrame', (callback) => {
      id += 1
      frames.set(id, callback)
      return id
    })
    vi.stubGlobal('cancelAnimationFrame', (frameId) => frames.delete(frameId))
    vi.spyOn(performance, 'now').mockImplementation(() => now)
  })

  afterEach(() => {
    vi.unstubAllGlobals()
  })

  it('counts up to the value', async () => {
    stubReducedMotion(false)
    const wrapper = mount(AnimatedNumber, { props: { value: 40, duration: 100 } })
    expect(wrapper.text()).toBe('0')

    step(50)
    await nextTick()
    expect(wrapper.text()).toBe('35')

    step(100)
    await nextTick()
    expect(wrapper.text()).toBe('40')
  })

  it('animates from the currently displayed value when the value changes', async () => {
    stubReducedMotion(false)
    const wrapper = mount(AnimatedNumber, { props: { value: 10, duration: 100 } })
    step(100)
    await nextTick()
    expect(wrapper.text()).toBe('10')

    await wrapper.setProps({ value: 20 })
    step(150)
    await nextTick()
    expect(wrapper.text()).toBe('19')

    step(200)
    await nextTick()
    expect(wrapper.text()).toBe('20')
  })

  it('shows the final value immediately with reduced motion', () => {
    stubReducedMotion(true)
    const wrapper = mount(AnimatedNumber, { props: { value: 42 } })
    expect(wrapper.text()).toBe('42')
  })

  it('uses the format prop', () => {
    stubReducedMotion(true)
    const wrapper = mount(AnimatedNumber, {
      props: { value: 5, format: (v) => `+${v} pts` },
    })
    expect(wrapper.text()).toBe('+5 pts')
  })
})
