import {
  BusIcon,
  ChevronDownIcon,
  CircleHelpIcon,
  CreditCardIcon,
  IdCardIcon,
  type LucideIcon,
  MessageSquareIcon,
  SmartphoneIcon,
  StoreIcon,
  TicketIcon,
} from 'lucide-react'
import { getTranslations } from 'next-intl/server'
import React from 'react'

import { AspectRatio } from '@/components/ui/aspect-ratio'
import { Badge } from '@/components/ui/badge'
import { buttonVariants } from '@/components/ui/button'
import { Card } from '@/components/ui/card'
import { Collapsible, CollapsibleContent, CollapsibleTrigger } from '@/components/ui/collapsible'
import { cn } from '@/lib/utils'
import type { purchaseMethodTypes } from '@/content/enums'
import type { OperatorView, PurchaseMethodView } from '@/content'

import { PhoneLink } from './OperatorHeader'
import { anchorTarget, OtherOwners, Section, type SectionOwner } from './Section'
import { anchorOf, hasContact } from './sections'

type Props = {
  methods: PurchaseMethodView[]
  operator: OperatorView
  owner?: SectionOwner
  // The same for the help card, which is one operator's phone number
  helpOwner?: SectionOwner
  // anchorSuffix() of the operator
  suffix?: string
}

type Steps = PurchaseMethodView['flows'][number]['steps']
type Photos = PurchaseMethodView['photos']

const icons: Record<(typeof purchaseMethodTypes)[number], LucideIcon> = {
  machine: TicketIcon,
  app: SmartphoneIcon,
  office: StoreIcon,
  contactless: CreditCardIcon,
  metrokarta: IdCardIcon,
  driver: BusIcon,
  sms: MessageSquareIcon,
  other: CircleHelpIcon,
}

// A step text with the URLs filled in from the operator's data (`links`) rendered as links
function StepText({ text, links }: { text: string; links?: string[] }) {
  if (!links?.length) return text
  const escaped = links.map((link) => link.replace(/[.*+?^${}()|[\]\\]/g, '\\$&'))
  const parts = text.split(new RegExp(`(${escaped.join('|')})`))
  return parts.map((part, index) =>
    links.includes(part) ? (
      <a
        key={index}
        href={part}
        target="_blank"
        rel="noopener noreferrer"
        className="wrap-anywhere underline underline-offset-3"
      >
        {part}
      </a>
    ) : (
      <React.Fragment key={index}>{part}</React.Fragment>
    ),
  )
}

// One flow of buying and starting the ride, drawn as stops on a line: ringed numbers joined by a black segment down to
// the next stop; the steps that start the ride (validate) are yellow
function StepList({ steps }: { steps: Steps }) {
  return (
    <ol className="grid gap-4">
      {steps.map((step, index) => (
        <li
          key={index}
          className="relative grid grid-cols-[2rem_minmax(0,1fr)] items-start gap-3 text-lg not-last:before:absolute not-last:before:top-8 not-last:before:-bottom-4 not-last:before:left-3.5 not-last:before:w-1 not-last:before:bg-foreground @max-[13rem]:grid-cols-1 @max-[13rem]:before:hidden"
        >
          <span
            aria-hidden="true"
            className={cn(
              'grid size-8 place-items-center rounded-full border-4 border-foreground text-sm font-bold',
              step.kind === 'buy'
                ? 'bg-background text-foreground'
                : 'bg-primary text-primary-foreground',
            )}
          >
            {index + 1}
          </span>
          <span className="min-w-0 wrap-anywhere">
            <StepText text={step.text} links={step.links} />
          </span>
        </li>
      ))}
    </ol>
  )
}

// 0–N photos with caption (what the validator / reader looks like); none renders nothing
async function PhotoList({ photos }: { photos: Photos }) {
  const t = await getTranslations('PurchaseMethods')
  if (!photos.length) return null

  return (
    <ul className="grid gap-4">
      {photos.map((photo, index) => (
        <li key={index}>
          <figure>
            <AspectRatio ratio={4 / 3} className="overflow-hidden rounded-lg border-2 bg-muted">
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img
                src={photo.image.url}
                alt={
                  photo.alt ||
                  photo.image.alt ||
                  t('photoAlt', { index: index + 1, count: photos.length })
                }
                loading="lazy"
                decoding="async"
                className="size-full object-cover"
              />
            </AspectRatio>
            <figcaption className="mt-2 text-sm">{photo.caption}</figcaption>
          </figure>
        </li>
      ))}
    </ul>
  )
}

const hasValidateStep = (method: PurchaseMethodView) =>
  method.flows.some((flow) => flow.steps.some((step) => step.kind === 'validate'))

const panel = 'grid grid-cols-1 content-start gap-4 p-4 sm:p-6'
const panelHeading = 'text-sm font-semibold tracking-wide uppercase'
const chip = 'h-auto max-w-full rounded-md px-2.5 text-[0.8125rem] font-semibold whitespace-normal'

// Each method expands in place (independent rows, first open); instructions sit right under it. The whole row is the
// button. Closed instructions stay in the HTML (`hiddenUntilFound`), so search engines and Ctrl+F reach them
export async function PurchaseMethods({ methods, operator, owner, helpOwner, suffix }: Props) {
  const t = await getTranslations('PurchaseMethods')
  const contactName = operator.shortName || operator.name

  return (
    <Section id={anchorOf('purchase', suffix)} title={t('title')} lead={t('lead')} owner={owner}>
      {!methods.length ? (
        <p className="text-muted-foreground">{t('empty')}</p>
      ) : (
        <div className="grid grid-cols-1 gap-3">
          {methods.map((method, index) => {
            const Icon = icons[method.type]
            const { flows } = method

            return (
              <Card key={index} className="@container gap-0 py-0">
                <Collapsible defaultOpen={index === 0}>
                  <h3>
                    <CollapsibleTrigger className="group flex min-h-19 w-full items-center gap-3 bg-highlight px-4 py-3.5 text-left transition-colors hover:bg-highlight-hover data-panel-open:border-b-2 sm:gap-4 sm:px-5 @max-[13rem]:flex-wrap @max-[13rem]:justify-between">
                      <span
                        className="grid size-11 shrink-0 place-items-center rounded-lg bg-primary text-primary-foreground ring-2 ring-border ring-inset"
                        aria-hidden="true"
                      >
                        <Icon className="size-5" />
                      </span>
                      {/* With very large text it stands below the icon and the button, so that nothing is cut */}
                      <span className="grid min-w-0 flex-1 justify-items-start gap-0.5 wrap-anywhere @max-[13rem]:order-last @max-[13rem]:basis-full">
                        <span className="text-lg leading-snug font-semibold">
                          {method.title ||
                            t(method.app ? `app.${method.app}` : `type.${method.type}`)}
                        </span>
                        {method.subtitle && (
                          <span className="text-sm font-normal text-muted-foreground">
                            {method.subtitle}
                          </span>
                        )}
                        {(method.onBoard || !!method.validation?.length) && (
                          <span className="mt-1.5 flex flex-wrap gap-1.5">
                            {method.onBoard && (
                              <Badge variant="outline" className={cn(chip, 'bg-background')}>
                                {t('onBoard')}
                              </Badge>
                            )}
                            {method.validation?.map((kind) => (
                              <Badge key={kind} className={cn(chip, 'border-border')}>
                                {t(`validationKind.${kind}`)}
                              </Badge>
                            ))}
                          </span>
                        )}
                      </span>
                      <span
                        className={cn(
                          buttonVariants({ variant: 'outline', size: 'lg' }),
                          // hover: too, so the outline variant's own hover:bg-muted doesn't win on the button itself
                          'shrink-0 group-hover:bg-primary group-hover:text-primary-foreground hover:bg-primary hover:text-primary-foreground dark:hover:bg-primary max-sm:size-11 max-sm:px-0',
                        )}
                      >
                        {/* Phones show the arrow alone; its name is still read out */}
                        <span className="group-data-panel-open:hidden max-sm:sr-only">
                          {t('show')}
                        </span>
                        <span className="hidden group-data-panel-open:inline max-sm:sr-only">
                          {t('hide')}
                        </span>
                        <ChevronDownIcon
                          aria-hidden="true"
                          className="motion-safe:transition-transform group-data-panel-open:rotate-180"
                        />
                      </span>
                    </CollapsibleTrigger>
                  </h3>
                  <CollapsibleContent hiddenUntilFound>
                    {/* The flows side by side (alternatives, each numbered on its own); photos of the validator / reader in
                        a yellow side panel; 2px black seams between */}
                    <div
                      className={cn(
                        'grid grid-cols-1 gap-0.5 bg-foreground',
                        method.photos.length > 0 && 'lg:grid-cols-[3fr_2fr]',
                      )}
                    >
                      <div className="grid grid-cols-1 gap-0.5">
                        {flows.length > 1 && (
                          <p className="bg-card px-4 py-3 font-semibold sm:px-6">
                            {t('variants', { count: flows.length })}
                          </p>
                        )}
                        <div
                          className={cn(
                            'grid grid-cols-1 gap-0.5',
                            flows.length > 1 && 'md:grid-cols-2',
                            flows.length === 3 && 'lg:grid-cols-3',
                          )}
                        >
                          {flows.map((flow, flowIndex) => (
                            <div key={flowIndex} className={cn(panel, 'bg-card')}>
                              {flows.length > 1 || flow.titles.length > 1 ? (
                                <h4 className="text-lg leading-snug font-bold">
                                  {flow.titles.map((title, titleIndex) => (
                                    <span key={titleIndex} className="block not-first:mt-1.5">
                                      {title}
                                    </span>
                                  ))}
                                </h4>
                              ) : (
                                <h4 className={panelHeading}>{t('stepsHeading')}</h4>
                              )}
                              <StepList steps={flow.steps} />
                            </div>
                          ))}
                        </div>
                        {!hasValidateStep(method) && !!method.validation?.length && (
                          <div className={cn(panel, 'bg-card')}>
                            {method.validation.map((kind) => (
                              <p
                                key={kind}
                                className="rounded-lg border-2 bg-highlight p-4 text-lg"
                              >
                                {kind === 'none'
                                  ? method.noValidationText || t('noValidationDefault')
                                  : t(`validationHint.${kind}`)}
                              </p>
                            ))}
                          </div>
                        )}
                      </div>
                      {method.photos.length > 0 && (
                        <div className={cn(panel, 'bg-highlight')}>
                          <h4 className={panelHeading}>{t('photosHeading')}</h4>
                          <PhotoList photos={method.photos} />
                        </div>
                      )}
                    </div>
                  </CollapsibleContent>
                </Collapsible>
              </Card>
            )
          })}
        </div>
      )}

      {hasContact(operator) && (
        <Card
          id={anchorOf('help', suffix)}
          tabIndex={-1}
          className={cn('mt-6 gap-3 bg-highlight px-4 py-5 text-base sm:px-6', anchorTarget)}
        >
          <div>
            <h3 className="text-lg font-semibold">
              {t('helpTitle')}
              {helpOwner && <span className="block font-bold">{helpOwner.name}</span>}
            </h3>
            <OtherOwners owner={helpOwner} />
          </div>
          <dl className="grid gap-x-8 gap-y-4 md:grid-cols-[auto_1fr]">
            {operator.hotline && (
              <div>
                <dt className="text-sm text-muted-foreground">
                  {t('hotline', { operator: contactName })}
                </dt>
                <dd>
                  <PhoneLink number={operator.hotline} />
                </dd>
              </div>
            )}
            {operator.servicePoint && (
              <div>
                <dt className="text-sm text-muted-foreground">
                  {t('servicePoint', { operator: contactName })}
                </dt>
                <dd className="mt-2 text-pretty">{operator.servicePoint}</dd>
              </div>
            )}
          </dl>
          <p className="text-sm text-muted-foreground">{t('helpDisclaimer')}</p>
        </Card>
      )}
    </Section>
  )
}
