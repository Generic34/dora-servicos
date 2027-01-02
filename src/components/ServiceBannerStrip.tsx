import React, { useEffect, useState } from 'react';
import { getServiceBannerUrl } from '../config/servicesEndpoints';
import { ServiceMiniAppId } from '../data/servicesCatalog';

interface ServiceBannerStripProps {
  serviceId: ServiceMiniAppId;
  serviceName: string;
}

/**
 * Scrollable horizontal photographic banner slot (height: 84px) mapped to
 * `${import.meta.env.BASE_URL}services/banners/<arquivo>`.
 * Silently collapses to null on error so a missing local asset never shows a broken image.
 */
export function ServiceBannerStrip({ serviceId, serviceName }: ServiceBannerStripProps) {
  const [hidden, setHidden] = useState(false);

  useEffect(() => {
    setHidden(false);
  }, [serviceId]);

  if (hidden) return null;

  return (
    <div className="w-full h-[84px] rounded-2xl overflow-hidden bg-slate-200/60 dark:bg-slate-800/60 shrink-0">
      <img
        src={getServiceBannerUrl(serviceId)}
        alt={`Faixa ilustrativa de ${serviceName}`}
        loading="lazy"
        onError={() => setHidden(true)}
        className="w-full h-full object-cover block"
      />
    </div>
  );
}
