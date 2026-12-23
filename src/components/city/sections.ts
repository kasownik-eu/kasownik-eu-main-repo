import type { OperatorView } from '@/content'

export const hasContact = (operator: OperatorView) =>
  Boolean(operator.hotline || operator.servicePoint)
