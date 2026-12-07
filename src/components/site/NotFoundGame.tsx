'use client'

import { Gamepad2Icon } from 'lucide-react'
import React, { useState } from 'react'

import { Button } from '@/components/ui/button'

// Placeholder: the game itself does not exist yet, the button only says so
export function NotFoundGame({ label, placeholder }: { label: string; placeholder: string }) {
  const [clicked, setClicked] = useState(false)

  return (
    <>
      <Button size="lg" className="w-full sm:w-auto" onClick={() => setClicked(true)}>
        <Gamepad2Icon aria-hidden="true" className="size-[22px]" />
        {label}
      </Button>
      {clicked && (
        <p role="status" className="basis-full text-platform">
          {placeholder}
        </p>
      )}
    </>
  )
}
