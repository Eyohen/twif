import { useEffect, useMemo, useState } from 'react';
import { api } from '../lib/api';

// Lists of orders carry each style picture as a marker only (`hasImage`), because
// the pictures were most of what a list weighed. A screen that shows pictures asks
// for the ones it is showing, here, and lays them over the order it already has.

export const fetchStyleImages = async (invoiceNumber) => {
  const response = await api.get(`/oms/invoices/sent/${encodeURIComponent(invoiceNumber)}/style-images`);
  return response.data?.data || null;
};

// A picture is either held in the order itself (dataUrl) or on Cloudinary (url).
// Screens that only show it read it as one, in a copy that is never saved.
// Only a Cloudinary https link is ever used as a picture's address, whatever the order holds.
export const safePictureUrl = (value) => {
  try {
    const url = new URL(String(value));
    return url.protocol === 'https:' && !url.username && !url.password && url.hostname === 'res.cloudinary.com' ? url.href : '';
  } catch {
    return '';
  }
};
export const displayPicture = (image) => {
  if (!image || image.dataUrl) return image;
  const url = safePictureUrl(image.url);
  return url ? { ...image, dataUrl: url } : image;
};
export const displayPictures = (list) => (Array.isArray(list) ? list.map(displayPicture) : []);

// The order with the pictures put back where their markers are.
export const mergeStyleImages = (job, pictures) => {
  if (!job || !pictures) return job;
  const items = Array.isArray(job.items)
    // A tailor is sent only their own garments, each marked with its place on the whole order
    // (`orderPosition`); the pictures are listed by that place, not by position in what they see.
    ? job.items.map((item, index) => {
      const place = Number.isInteger(item?.orderPosition) ? item.orderPosition : index;
      return pictures.items?.[place]?.length ? { ...item, styleImages: pictures.items[place] } : item;
    })
    : job.items;
  return { ...job, items, styleImages: pictures.sheet?.length ? pictures.sheet : job.styleImages };
};

// The pictures of one order, once it is wanted. Nothing is fetched without a number.
export const useStyleImages = (invoiceNumber) => {
  const [loaded, setLoaded] = useState({ invoiceNumber: '', pictures: null });
  useEffect(() => {
    if (!invoiceNumber) return undefined;
    let current = true;
    fetchStyleImages(invoiceNumber)
      .then((pictures) => { if (current) setLoaded({ invoiceNumber, pictures }); })
      .catch(() => {});
    return () => { current = false; };
  }, [invoiceNumber]);
  return loaded.invoiceNumber === invoiceNumber ? loaded.pictures : null;
};

export const useWithStyleImages = (job) => {
  const pictures = useStyleImages(job?.invoiceNumber);
  return useMemo(() => mergeStyleImages(job, pictures), [job, pictures]);
};
