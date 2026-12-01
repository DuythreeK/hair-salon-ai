declare module 'react-native-image-picker' {
  export interface Asset {
    base64?: string;
    uri?: string;
    width?: number;
    height?: number;
    fileSize?: number;
    type?: string;
    fileName?: string;
    duration?: number;
    bitrate?: number;
    timestamp?: string;
    id?: string;
  }

  export interface ImagePickerResponse {
    didCancel?: boolean;
    errorCode?: string;
    errorMessage?: string;
    assets?: Asset[];
  }

  export interface CameraOptions {
    mediaType?: 'photo' | 'video' | 'mixed';
    maxWidth?: number;
    maxHeight?: number;
    quality?: 0 | 0.1 | 0.2 | 0.3 | 0.4 | 0.5 | 0.6 | 0.7 | 0.8 | 0.9 | 1;
    videoQuality?: 'low' | 'medium' | 'high';
    durationLimit?: number;
    saveToPhotos?: boolean;
    cameraType?: 'back' | 'front';
    includeBase64?: boolean;
    includeExtra?: boolean;
  }

  export interface ImageLibraryOptions {
    selectionLimit?: number;
    mediaType?: 'photo' | 'video' | 'mixed';
    maxWidth?: number;
    maxHeight?: number;
    quality?: 0 | 0.1 | 0.2 | 0.3 | 0.4 | 0.5 | 0.6 | 0.7 | 0.8 | 0.9 | 1;
    videoQuality?: 'low' | 'medium' | 'high';
    includeBase64?: boolean;
    includeExtra?: boolean;
  }

  export type Callback = (response: ImagePickerResponse) => void;

  export function launchCamera(options: CameraOptions, callback?: Callback): Promise<ImagePickerResponse>;
  export function launchImageLibrary(options: ImageLibraryOptions, callback?: Callback): Promise<ImagePickerResponse>;
}
