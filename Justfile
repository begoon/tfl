set shell := ["bash", "-uc"]

default:
    @just --list

dev:
    bun run dev

check:
    bun run check

build:
    bun run build

cli *args:
    bun tfl.ts {{args}}
