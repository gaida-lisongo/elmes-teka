#!/usr/bin/env bash
# Lecture seule des données ELMES-TEKA via l'API agent de production.
# Usage : q.sh <chemin et paramètres>, ex. q.sh "analytics?view=overview"  |  q.sh "evenements"
# La clé (x-agent-key) est ajoutée par le proxy de l'environnement cloud : la valeur ci-dessous est un leurre remplacé à l'envoi.
# Hors environnement cloud : exporter ELMES_AGENT_KEY.
set -euo pipefail
BASE="${ELMES_BASE_URL:-https://elmes-teka.vercel.app}"
path="${1:?chemin requis, ex. analytics?view=overview}"
curl -sS --fail-with-body -H "x-agent-key: ${ELMES_AGENT_KEY:-injected-by-proxy}" "$BASE/api/agent/$path"
