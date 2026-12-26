<script setup lang="ts">
import { computed } from 'vue'
import type { Group } from '../types'

const MAX_VISIBLE = 2

const props = defineProps<{ groups: Group[] }>()

const visible = computed(() => props.groups.slice(0, MAX_VISIBLE))
const hiddenCount = computed(() => props.groups.length - visible.value.length)
const allNames = computed(() => props.groups.map(g => g.name).join(', '))
</script>

<template>
  <span v-if="groups.length" class="group-badges" :title="allNames">
    <span v-for="g in visible" :key="g.id" class="group-badge">{{ g.name }}</span>
    <span v-if="hiddenCount > 0" class="group-badge group-badge-more">+{{ hiddenCount }}</span>
  </span>
</template>

<style>
.group-badges { display: flex; gap: 4px; min-width: 0; overflow: hidden; }
.group-badge {
  min-width: 0;
  max-width: 90px;
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
  padding: 0 5px;
  border-radius: 4px;
  font-size: 11px;
  line-height: 16px;
  color: var(--group-color);
  background: var(--group-color-bg);
}
.group-badge-more { flex-shrink: 0; }
</style>
